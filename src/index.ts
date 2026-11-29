const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

const parseHex = (input: string): string | null => {
   let hex = input.trim().replace(/^#/, "");
   if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split("").map((part) => part + part).join("");
   return /^[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null;
};

const hexToHsl = (hex: string) => {
   const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
   const max = Math.max(r, g, b);
   const min = Math.min(r, g, b);
   const l = (max + min) / 2;
   
   let h = 0;
   let s = 0;
   
   if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r 
         ? (g - b) / d + (g < b ? 6 : 0) 
         : max === g 
            ? (b - r) / d + 2 
            : (r - g) / d + 4;
      h /= 6;
   }
   
   return { hue: h * 360, saturation: s * 100, lightness: l * 100 };
};

const luminance = (hex: string) => {
   const channel = (value: number) => {
      const norm = value / 255;
      return norm <= 0.03928 ? norm / 12.92 : ((norm + 0.055) / 1.055) ** 2.4;
   };
   return 0.2126 * channel(parseInt(hex.slice(0, 2), 16)) +
      0.7152 * channel(parseInt(hex.slice(2, 4), 16)) +
      0.0722 * channel(parseInt(hex.slice(4, 6), 16));
};

const hsl = (hue: number, saturation: number, lightness: number) =>
   `hsl(${hue.toFixed(1)} ${clamp(saturation).toFixed(1)}% ${clamp(lightness).toFixed(1)}%)`;

const getLuminanceFromHsl = (h: number, s: number, l: number) => {
   s /= 100;
   l /= 100;
   const a = s * Math.min(l, 1 - l);
   const f = (n: number) => {
      const k = (n + h / 30) % 12;
      return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
   };
   const channel = (value: number) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
   return 0.2126 * channel(f(0)) + 0.7152 * channel(f(8)) + 0.0722 * channel(f(4));
};

const getContrast = (lum1: number, lum2: number) => {
   const a = Math.max(lum1, lum2);
   const b = Math.min(lum1, lum2);
   return (a + 0.05) / (b + 0.05);
};

const apply = () => {
   const themes = phoenix.themes;
   if (!themes) return;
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
   
   const bgLum = getLuminanceFromHsl(hue, saturation, lightness);
   const mutedSat = Math.min(saturation, 16);
   let mutedL = dark ? 72 : 32;
   let mutedLum = getLuminanceFromHsl(hue, mutedSat, mutedL);
   let ratio = getContrast(mutedLum, bgLum);
   
   let iter = 0;
   while (ratio < 4.5 && iter < 50) {
      mutedL += dark ? 2 : -2;
      mutedLum = getLuminanceFromHsl(hue, mutedSat, mutedL);
      ratio = getContrast(mutedLum, bgLum);
      iter++;
      if (mutedL >= 100 || mutedL <= 0) break;
   }
   const muted = hsl(hue, mutedSat, clamp(mutedL));
   
   const border = hsl(hue, Math.min(saturation, 26), dark ? clamp(lightness + 14) : clamp(lightness - 14));
   const step = dark ? 3 : -3;
   
   const radiusRaw = Number(settings.radius ?? "1");
   const radius = clamp(Number.isFinite(radiusRaw) ? radiusRaw : 1, 0, 1.5);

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
  --radius-scale: ${radius};
}`;
   
   try {
      themes.setCss(css);
   } catch (err) {
      phoenix.log.warn(`client-theme: ${err}`);
   }
};

const settings = phoenix.settings.define({
   color: {
      type: "text",
      title: "Client colour",
      description: "A hex colour, like 313338 or #5865f2",
      default: "141219",
      onChange: () => apply(),
   },
   mode: {
      type: "select",
      title: "Mode",
      description: "Pick the palette from the colour",
      options: [
         { value: "auto", label: "Match colour" },
         { value: "dark", label: "Dark" },
         { value: "light", label: "Light" },
      ],
      default: "auto",
      onChange: () => apply(),
   },
   accent: {
      type: "text",
      title: "Accent colour",
      description: "Optional hex colour for buttons and links",
      default: "cbb7ff",
      onChange: () => apply(),
   },
   radius: {
      type: "select",
      title: "Corner rounding",
      description: "Scales Discord's corner radius safely",
      options: [
         { value: "0", label: "Square" },
         { value: "0.5", label: "Subtle" },
         { value: "1", label: "Default" },
         { value: "1.5", label: "Soft" },
      ],
      default: "1",
      onChange: () => apply(),
   },
});

apply();
