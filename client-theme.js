// @description Tints the whole client from one colour
// @version 0.1.0
// @author greg
(() => {

  // src/index.ts
  var clamp = (value) => Math.min(100, Math.max(0, value));
  var parseHex = (input) => {
    let hex = input.trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(hex))
      hex = hex.split("").map((part) => part + part).join("");
    return /^[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null;
  };
  var hexToHsl = (hex) => {
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const lightness = (max + min) / 2;
    if (delta === 0)
      return { hue: 0, saturation: 0, lightness: lightness * 100 };
    const saturation = delta / (1 - Math.abs(2 * lightness - 1));
    let hue;
    if (max === r)
      hue = (g - b) / delta % 6;
    else if (max === g)
      hue = (b - r) / delta + 2;
    else
      hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0)
      hue += 360;
    return { hue, saturation: saturation * 100, lightness: lightness * 100 };
  };
  var luminance = (hex) => {
    const channel = (value) => {
      const norm = value / 255;
      return norm <= 0.03928 ? norm / 12.92 : ((norm + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(parseInt(hex.slice(0, 2), 16)) + 0.7152 * channel(parseInt(hex.slice(2, 4), 16)) + 0.0722 * channel(parseInt(hex.slice(4, 6), 16));
  };
  var hsl = (hue, saturation, lightness) => `hsl(${hue.toFixed(1)} ${clamp(saturation).toFixed(1)}% ${clamp(lightness).toFixed(1)}%)`;
  var apply = () => {
    const themes = phoenix.themes;
    if (!themes)
      return;
    if (!themes.supported()) {
      phoenix.log.info("client-theme: this Discord build can't be themed");
      return;
    }
    const hex = parseHex(settings.color) ?? "141219";
    const { hue, saturation, lightness } = hexToHsl(hex);
    const dark = settings.mode === "auto" ? luminance(hex) < 0.45 : settings.mode === "dark";
    const accentHex = parseHex(settings.accent);
    const accent = accentHex ? `#${accentHex}` : hsl(hue, Math.max(saturation, 42), dark ? 62 : 45);
    const text = hsl(hue, Math.min(saturation, 12), dark ? 96 : 8);
    const muted = hsl(hue, Math.min(saturation, 16), dark ? 72 : 32);
    const border = hsl(hue, Math.min(saturation, 26), dark ? clamp(lightness + 14) : clamp(lightness - 14));
    const step = dark ? 3 : -3;
    const css = `/* @mode ${dark ? "dark" : "light"} */
:root {
  --theme-h: ${hue.toFixed(1)};
  --theme-s: ${clamp(saturation).toFixed(1)}%;
  --theme-l: ${clamp(lightness).toFixed(1)}%;
  --bg-primary: ${hsl(hue, saturation, lightness)};
  --bg-secondary: ${hsl(hue, saturation, lightness + step)};
  --bg-tertiary: ${hsl(hue, saturation, lightness - step)};
  --bg-elevated: ${hsl(hue, saturation, lightness + step * 2)};
  --accent-color: ${accent};
  --text-normal: ${text};
  --text-muted: ${muted};
  --ui-border-color: ${border};
}`;
    try {
      themes.setCss(css);
    } catch (err) {
      phoenix.log.warn(`client-theme: ${err}`);
    }
  };
  var settings = phoenix.settings.define({
    color: {
      type: "text",
      title: "Client colour",
      description: "A hex colour, like 313338 or #5865f2",
      default: "141219",
      onChange: () => apply()
    },
    mode: {
      type: "select",
      title: "Mode",
      description: "Pick the palette from the colour",
      options: [
        { value: "auto", label: "Match colour" },
        { value: "dark", label: "Dark" },
        { value: "light", label: "Light" }
      ],
      default: "auto",
      onChange: () => apply()
    },
    accent: {
      type: "text",
      title: "Accent colour",
      description: "Optional hex colour for buttons and links",
      default: "cbb7ff",
      onChange: () => apply()
    }
  });
  apply();
})();
