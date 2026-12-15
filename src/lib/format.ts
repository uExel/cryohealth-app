import type { Lang, Tier } from '../design/theme';
import { TIER_LABEL } from '../design/theme';
import { StringKey, translate } from './strings';
import { localizeDigits } from './i18n';

/** "2h ago" / "Just now" from a server ISO timestamp, in the given language (English by default). */
export function relativeTime(iso: string, lang: Lang = 'en'): string {
  const ms = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return translate(lang, 'time.justNow');
  if (minutes < 60) return translate(lang, 'time.minutesAgo', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return translate(lang, 'time.hoursAgo', { n: hours });
  const days = Math.floor(hours / 24);
  return translate(lang, 'time.daysAgo', { n: days });
}

export const TIER_LABEL_UR: Record<Tier, string> = {
  normal: 'عام',
  watch: 'نگرانی',
  high: 'زیادہ خطرہ',
  critical: 'بحران',
};

/** The tier word shown to the user: English capitals, or the Urdu word. */
export const tierLabel = (tier: Tier, lang: Lang): string => (lang === 'ur' ? TIER_LABEL_UR[tier] : TIER_LABEL[tier]);

const MS_PER_MINUTE = 60_000;

function parseInstant(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The wall-clock fields of `date` in a zone `offsetMinutes` east of UTC. Done with plain
 *  arithmetic rather than Intl, so the result is the same on every JS engine and a test can
 *  pin the zone. Defaults to the phone's own zone for that moment (daylight saving included). */
function wallClock(date: Date, offsetMinutes?: number) {
  const offset = offsetMinutes ?? -date.getTimezoneOffset();
  const shifted = new Date(date.getTime() + offset * MS_PER_MINUTE);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hh: String(shifted.getUTCHours()).padStart(2, '0'),
    mm: String(shifted.getUTCMinutes()).padStart(2, '0'),
  };
}

/** The API sends an alert's impact window as UTC ISO timestamps ("2026-12-15T08:00:00.000Z").
 *  Shows them as the phone's local time instead, in the app's language and digits:
 *  "15 Dec, 13:00 – 19:00", or "15 Dec, 13:00 – 16 Dec, 07:00" across midnight. A window with
 *  only one end shows just that end; no usable timestamp at all gives undefined, so the caller
 *  hides the row rather than print raw text. `offsetMinutes` pins the zone (tests only). */
export function formatAlertWindow(
  start: string | null | undefined,
  end: string | null | undefined,
  lang: Lang = 'en',
  offsetMinutes?: number,
): string | undefined {
  const from = parseInstant(start);
  const to = parseInstant(end);
  if (!from && !to) return undefined;

  const full = (date: Date) => {
    const w = wallClock(date, offsetMinutes);
    const month = translate(lang, `month.${w.month}` as StringKey);
    return `${w.day} ${month}${translate(lang, 'common.separator')}${w.hh}:${w.mm}`;
  };

  let text: string;
  if (from && to) {
    const a = wallClock(from, offsetMinutes);
    const b = wallClock(to, offsetMinutes);
    const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
    text = `${full(from)} – ${sameDay ? `${b.hh}:${b.mm}` : full(to)}`;
  } else {
    text = full((from ?? to) as Date);
  }
  return localizeDigits(text, lang);
}
