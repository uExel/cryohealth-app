import fs from "fs";
import path from "path";
import { bannerFor, themeFor, ThemeName } from "../theme";

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

const luminance = ([r, g, b]: Rgb) => {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const ratio = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const over = (fg: Rgb, bg: Rgb, opacity: number): Rgb =>
  fg.map((v, i) => Math.round(v * opacity + bg[i] * (1 - opacity))) as Rgb;

const THEMES: ThemeName[] = ["light", "dark"];
const MIN = 4.5;

describe.each(THEMES)("%s theme: text on filled surfaces is readable", (name) => {
  const { color } = themeFor(name);

  test("onAccent on the accent fill (buttons, syncing banner, checkbox tick)", () => {
    expect(ratio(toRgb(color.onAccent), toRgb(color.accent))).toBeGreaterThanOrEqual(MIN);
  });

  test("onAccent on the pressed accent fill", () => {
    expect(ratio(toRgb(color.onAccent), toRgb(color.accentInk))).toBeGreaterThanOrEqual(MIN);
  });

  test("onTier on the critical fill (SOS, tab badge, critical badge, critical screen)", () => {
    expect(ratio(toRgb(color.onTier), toRgb(color.tier.critical))).toBeGreaterThanOrEqual(MIN);
  });

  test("the critical screen's secondary text, drawn at 0.9 opacity, stays readable", () => {
    const blended = over(toRgb(color.onTier), toRgb(color.tier.critical), 0.9);
    expect(ratio(blended, toRgb(color.tier.critical))).toBeGreaterThanOrEqual(MIN);
  });

  test("the syncing banner text on its own fill", () => {
    const banner = bannerFor(themeFor(name), "syncing")!;
    expect(ratio(toRgb(banner.fg), toRgb(banner.bg))).toBeGreaterThanOrEqual(MIN);
  });
});

describe("dark theme: onTier on every solid tier fill", () => {
  const { color } = themeFor("dark");
  test.each(["normal", "watch", "high", "critical"] as const)("%s", (tier) => {
    expect(ratio(toRgb(color.onTier), toRgb(color.tier[tier]))).toBeGreaterThanOrEqual(MIN);
  });
});

describe("themed surfaces use theme tokens, not a fixed white", () => {
  const root = path.resolve(__dirname, "../..");
  const files = ["design/styles.ts", "components/ui.tsx", "components/chrome.tsx", "app/critical.tsx"];

  test("no hardcoded white in the shared styles, buttons, chrome or critical screen", () => {
    // White is 2.65:1 on the dark accent and 2.81:1 on the dark critical fill. Use
    // `color.onAccent` or `color.onTier`, which are dark ink in the dark theme.
    const offenders: string[] = [];
    for (const file of files) {
      fs.readFileSync(path.join(root, file), "utf8")
        .split(/\r?\n/)
        .forEach((line, i) => {
          const code = line.replace(/\/\/.*$/, "");
          if (/['"]#fff(fff)?['"]|rgba\(255,\s*255,\s*255/.test(code)) offenders.push(`${file}:${i + 1}  ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
  });
});
