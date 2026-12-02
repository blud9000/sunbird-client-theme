use std::{
   cell::RefCell,
   fmt::Write as _,
};

use sunbird::plugin::{
   appearance::{
      Look,
      LookError,
      theme_css,
      themes,
   },
   log::{
      Level,
      write,
   },
   settings::{
      Choice,
      Kind,
      Select,
      Spec,
      Value,
      define,
      get,
   },
};

const DEFAULT_COLOR: &str = "141219";
const DEFAULT_ACCENT: &str = "cbb7ff";

thread_local! {
   static SHOWN: RefCell<Option<Look>> = const { RefCell::new(None) };
}

fn clamp(value: f64, min: f64, max: f64) -> f64 {
   value.max(min).min(max)
}

fn parse_hex(input: &str) -> Option<String> {
   let trimmed = input.trim();
   let mut hex = trimmed.strip_prefix('#').unwrap_or(trimmed).to_ascii_lowercase();
   if hex.len() == 3 && hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
      hex = hex.chars().flat_map(|part| [part, part]).collect();
   }
   (hex.len() == 6 && hex.bytes().all(|byte| byte.is_ascii_hexdigit())).then_some(hex)
}

fn hex_to_hsl(hex: &str) -> (f64, f64, f64) {
   let channel = |index: usize| {
      u8::from_str_radix(&hex[index..index + 2], 16)
         .map_or(0.0, |value| f64::from(value) / 255.0)
   };
   let (red, green, blue) = (channel(0), channel(2), channel(4));
   let max = red.max(green).max(blue);
   let min = red.min(green).min(blue);
   let lightness = (max + min) / 2.0;

   if max == min {
      return (0.0, 0.0, lightness * 100.0);
   }

   let delta = max - min;
   let saturation = if lightness > 0.5 {
      delta / (2.0 - max - min)
   } else {
      delta / (max + min)
   };
   let hue = (if max == red {
      (green - blue) / delta + if green < blue { 6.0 } else { 0.0 }
   } else if max == green {
      (blue - red) / delta + 2.0
   } else {
      (red - green) / delta + 4.0
   }) / 6.0;

   (hue * 360.0, saturation * 100.0, lightness * 100.0)
}

fn luminance(hex: &str) -> f64 {
   let channel = |index: usize| {
      let value = u8::from_str_radix(&hex[index..index + 2], 16).map_or(0.0, f64::from) / 255.0;
      if value <= 0.039_28 {
         value / 12.92
      } else {
         ((value + 0.055) / 1.055).powf(2.4)
      }
   };
   0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
}

fn hsl(hue: f64, saturation: f64, lightness: f64) -> String {
   format!(
      "hsl({hue:.1} {:.1}% {:.1}%)",
      clamp(saturation, 0.0, 100.0),
      clamp(lightness, 0.0, 100.0)
   )
}

fn luminance_from_hsl(hue: f64, saturation: f64, lightness: f64) -> f64 {
   let saturation = saturation / 100.0;
   let lightness = lightness / 100.0;
   let amount = saturation * lightness.min(1.0 - lightness);
   let channel = |n: f64| {
      let k = (n + hue / 30.0) % 12.0;
      let value = lightness - amount * (k - 3.0).min((9.0 - k).min(1.0)).max(-1.0);
      if value <= 0.039_28 {
         value / 12.92
      } else {
         ((value + 0.055) / 1.055).powf(2.4)
      }
   };
   0.2126 * channel(0.0) + 0.7152 * channel(8.0) + 0.0722 * channel(4.0)
}

fn contrast(first: f64, second: f64) -> f64 {
   let high = first.max(second);
   let low = first.min(second);
   (high + 0.05) / (low + 0.05)
}

/// Builds the stylesheet, keeping muted text above WCAG AA contrast against
/// the chosen background.
fn stylesheet(color: &str, mode: &str, accent: &str, radius: f64) -> String {
   let hex = parse_hex(color).unwrap_or_else(|| DEFAULT_COLOR.to_owned());
   let (hue, saturation, lightness) = hex_to_hsl(&hex);
   let dark = match mode {
      "dark" => true,
      "light" => false,
      _ => luminance(&hex) < 0.45,
   };

   let accent = parse_hex(accent).map_or_else(
      || hsl(hue, saturation.max(42.0), if dark { 62.0 } else { 45.0 }),
      |accent| format!("#{accent}"),
   );
   let text = hsl(hue, saturation.min(12.0), if dark { 96.0 } else { 8.0 });

   let background = luminance_from_hsl(hue, saturation, lightness);
   let muted_saturation = saturation.min(16.0);
   let mut muted_lightness = if dark { 72.0 } else { 32.0 };
   let mut muted_luminance = luminance_from_hsl(hue, muted_saturation, muted_lightness);
   let mut ratio = contrast(muted_luminance, background);
   let mut iteration = 0;
   while ratio < 4.5 && iteration < 50 {
      muted_lightness += if dark { 2.0 } else { -2.0 };
      muted_luminance = luminance_from_hsl(hue, muted_saturation, muted_lightness);
      ratio = contrast(muted_luminance, background);
      iteration += 1;
      if muted_lightness >= 100.0 || muted_lightness <= 0.0 {
         break;
      }
   }
   let muted = hsl(hue, muted_saturation, clamp(muted_lightness, 0.0, 100.0));
   let border = hsl(
      hue,
      saturation.min(26.0),
      if dark {
         clamp(lightness + 14.0, 0.0, 100.0)
      } else {
         clamp(lightness - 14.0, 0.0, 100.0)
      },
   );
   let step = if dark { 3.0 } else { -3.0 };

   let mut css = String::new();
   let _ = writeln!(css, "/* @mode {} */", if dark { "dark" } else { "light" });
   css.push_str(":root {\n");
   let _ = writeln!(css, "  --theme-h: {hue:.1};");
   let _ = writeln!(
      css,
      "  --theme-s: {:.1}%;",
      clamp(saturation, 0.0, 100.0)
   );
   let _ = writeln!(
      css,
      "  --theme-l: {:.1}%;",
      clamp(lightness, 0.0, 100.0)
   );
   let _ = writeln!(css, "  --bg-primary: {};", hsl(hue, saturation, lightness));
   let _ = writeln!(
      css,
      "  --bg-secondary: {};",
      hsl(hue, saturation, lightness + step)
   );
   let _ = writeln!(
      css,
      "  --bg-tertiary: {};",
      hsl(hue, saturation, lightness - step)
   );
   let _ = writeln!(
      css,
      "  --bg-elevated: {};",
      hsl(hue, saturation, step.mul_add(2.0, lightness))
   );
   let _ = writeln!(css, "  --accent-color: {accent};");
   let _ = writeln!(css, "  --text-normal: {text};");
   let _ = writeln!(css, "  --text-muted: {muted};");
   let _ = writeln!(css, "  --ui-border-color: {border};");
   let _ = writeln!(css, "  --radius-scale: {radius};");
   css.push('}');
   css
}

fn apply(color: &str, mode: &str, accent: &str, radius: f64) {
   let css = stylesheet(color, mode, accent, radius);
   let look = theme_css(&css);
   // The old look goes first, so dropping it cannot take back the new one.
   SHOWN.set(None);
   match look {
      Ok(look) => SHOWN.set(Some(look)),
      Err(LookError::Failed(why)) => write(Level::Warn, &format!("client-theme: {why}")),
      Err(LookError::NotOnThisPlatform) => {},
   }
}

fn value(key: &str, fallback: &str) -> String {
   match get(key) {
      Value::Text(text) => text,
      _ => fallback.to_owned(),
   }
}

fn define_page() {
   define(&[
      Spec {
         key:         "color".to_owned(),
         title:       "Client colour".to_owned(),
         description: Some("A hex colour, like 313338 or #5865f2".to_owned()),
         kind:        Kind::Text(DEFAULT_COLOR.to_owned()),
      },
      Spec {
         key:         "mode".to_owned(),
         title:       "Mode".to_owned(),
         description: Some("Pick the palette from the colour".to_owned()),
         kind:        Kind::Select(Select {
            options: vec![
               Choice {
                  value: "auto".to_owned(),
                  label: "Match colour".to_owned(),
               },
               Choice {
                  value: "dark".to_owned(),
                  label: "Dark".to_owned(),
               },
               Choice {
                  value: "light".to_owned(),
                  label: "Light".to_owned(),
               },
            ],
            default: "auto".to_owned(),
         }),
      },
      Spec {
         key:         "accent".to_owned(),
         title:       "Accent colour".to_owned(),
         description: Some("Optional hex colour for buttons and links".to_owned()),
         kind:        Kind::Text(DEFAULT_ACCENT.to_owned()),
      },
      Spec {
         key:         "radius".to_owned(),
         title:       "Corner rounding".to_owned(),
         description: Some("Scales Discord's corner radius safely".to_owned()),
         kind:        Kind::Select(Select {
            options: vec![
               Choice {
                  value: "0".to_owned(),
                  label: "Square".to_owned(),
               },
               Choice {
                  value: "0.5".to_owned(),
                  label: "Subtle".to_owned(),
               },
               Choice {
                  value: "1".to_owned(),
                  label: "Default".to_owned(),
               },
               Choice {
                  value: "1.5".to_owned(),
                  label: "Soft".to_owned(),
               },
            ],
            default: "1".to_owned(),
         }),
      },
   ]);
}

fn current() -> (String, String, String, f64) {
   let color = value("color", DEFAULT_COLOR);
   let mode = value("mode", "auto");
   let accent = value("accent", DEFAULT_ACCENT);
   let radius = value("radius", "1").parse::<f64>().unwrap_or(1.0);
   (color, mode, accent, clamp(radius, 0.0, 1.5))
}

struct ClientTheme;

#[sunbird_sdk::plugin(
   description: "Tints the whole client from one colour",
   version: "0.2.0",
   author: "greg",
)]
impl Plugin for ClientTheme {
   async fn init() -> Result<(), String> {
      define_page();
      match themes() {
         Ok(_) => {
            let (color, mode, accent, radius) = current();
            apply(&color, &mode, &accent, radius);
         },
         Err(LookError::NotOnThisPlatform) => {
            write(Level::Info, "client-theme: this Discord build can't be themed");
         },
         Err(LookError::Failed(why)) => {
            write(Level::Warn, &format!("client-theme: {why}"));
         },
      }
      Ok(())
   }

   async fn setting_changed(_key: String, _value: Value) {
      let (color, mode, accent, radius) = current();
      apply(&color, &mode, &accent, radius);
   }
}
