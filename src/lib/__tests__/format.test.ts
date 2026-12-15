import { formatAlertWindow, relativeTime, tierLabel } from "../format";

const NOW = Date.parse("2026-11-25T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

beforeEach(() => {
  jest.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe("relativeTime in English (unchanged from before Urdu)", () => {
  test.each([
    [30_000, "Just now"],
    [MIN, "1m ago"],
    [59 * MIN, "59m ago"],
    [HOUR, "1h ago"],
    [23 * HOUR, "23h ago"],
    [DAY, "1d ago"],
    [3 * DAY, "3d ago"],
  ])("%d ms ago reads %j", (ms, text) => {
    expect(relativeTime(ago(ms))).toBe(text);
    expect(relativeTime(ago(ms), "en")).toBe(text);
  });
});

describe("relativeTime in Urdu", () => {
  test.each([
    [30_000, "ابھی"],
    [5 * MIN, "۵ منٹ پہلے"],
    [2 * HOUR, "۲ گھنٹے پہلے"],
    [3 * DAY, "۳ دن پہلے"],
    [12 * DAY, "۱۲ دن پہلے"],
  ])("%d ms ago reads %j", (ms, text) => {
    expect(relativeTime(ago(ms), "ur")).toBe(text);
  });
});

describe("tierLabel", () => {
  test("English capitals", () => {
    expect(tierLabel("critical", "en")).toBe("CRITICAL");
    expect(tierLabel("normal", "en")).toBe("NORMAL");
  });

  test("Urdu words, all four tiers present and different", () => {
    const words = (["normal", "watch", "high", "critical"] as const).map((t) => tierLabel(t, "ur"));
    expect(words.every((w) => /[؀-ۿ]/.test(w))).toBe(true);
    expect(new Set(words).size).toBe(4);
  });
});

describe("formatAlertWindow", () => {
  // The API sends the window as UTC ISO timestamps. These are Pakistan time (UTC+5).
  const PKT = 5 * 60;

  test("the old behaviour printed the raw API timestamps (what this fixes)", () => {
    const start = "2026-12-15T08:00:00.000Z";
    const end = "2026-12-15T14:00:00.000Z";
    expect([start, end].join(" – ")).toBe("2026-12-15T08:00:00.000Z – 2026-12-15T14:00:00.000Z");
    expect(formatAlertWindow(start, end, "en", PKT)).not.toMatch(/[TZ]\d|\.000Z/);
  });

  test("shows local time on one line when both ends fall on the same day", () => {
    expect(formatAlertWindow("2026-12-15T08:00:00.000Z", "2026-12-15T14:00:00.000Z", "en", PKT)).toBe(
      "15 Dec, 13:00 – 19:00",
    );
  });

  test("shows both dates when the window crosses local midnight", () => {
    // 20:00Z is 01:00 the next day in UTC+5.
    expect(formatAlertWindow("2026-12-15T17:00:00.000Z", "2026-12-15T20:00:00.000Z", "en", PKT)).toBe(
      "15 Dec, 22:00 – 16 Dec, 01:00",
    );
  });

  test("the same instants read differently in another zone (it converts, not just reformats)", () => {
    expect(formatAlertWindow("2026-12-15T08:00:00.000Z", "2026-12-15T14:00:00.000Z", "en", 0)).toBe(
      "15 Dec, 08:00 – 14:00",
    );
  });

  test("a window with one end shows just that end", () => {
    expect(formatAlertWindow("2026-12-15T08:00:00.000Z", undefined, "en", PKT)).toBe("15 Dec, 13:00");
    expect(formatAlertWindow(null, "2026-12-15T14:00:00.000Z", "en", PKT)).toBe("15 Dec, 19:00");
  });

  test("no usable timestamp gives undefined, so the row is hidden rather than printing junk", () => {
    expect(formatAlertWindow(undefined, undefined, "en", PKT)).toBeUndefined();
    expect(formatAlertWindow(null, null, "en", PKT)).toBeUndefined();
    expect(formatAlertWindow("", "", "en", PKT)).toBeUndefined();
    expect(formatAlertWindow("not a date", "also not", "en", PKT)).toBeUndefined();
  });

  test("an unusable end does not hide a good start", () => {
    expect(formatAlertWindow("2026-12-15T08:00:00.000Z", "garbage", "en", PKT)).toBe("15 Dec, 13:00");
  });

  test("Urdu uses Urdu month names, the Urdu comma and Urdu digits", () => {
    const text = formatAlertWindow("2026-12-15T08:00:00.000Z", "2026-12-15T14:00:00.000Z", "ur", PKT);
    expect(text).toBe("۱۵ دسمبر، ۱۳:۰۰ – ۱۹:۰۰");
    expect(text).not.toMatch(/[0-9A-Za-z]/);
  });

  test("covers every month name in both languages", () => {
    for (let m = 1; m <= 12; m++) {
      const iso = new Date(Date.UTC(2026, m - 1, 10, 12)).toISOString();
      expect(formatAlertWindow(iso, undefined, "en", 0)).toMatch(/^10 [A-Z][a-z]{2}, 12:00$/);
      expect(formatAlertWindow(iso, undefined, "ur", 0)).toMatch(/^۱۰ \S+، ۱۲:۰۰$/);
    }
  });

  test("defaults to the phone's own timezone", () => {
    const iso = "2026-12-15T08:00:00.000Z";
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    expect(formatAlertWindow(iso, undefined, "en")).toBe(`${d.getDate()} Dec, ${hh}:${mm}`);
  });
});
