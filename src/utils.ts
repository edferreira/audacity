/**
 * Shared string, date and array helpers.
 */

/**
 * Turns a title into a URL-friendly slug.
 *
 * @example slugify("Hello World")   // "hello-world"
 * @example slugify("Café Déjà Vu")  // "cafe-deja-vu"
 * @example slugify("Hello - World") // "hello-world"
 */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // strip accents (é -> e)
    .toLowerCase()
    .replace(/[\s_]+/g, "-") // whitespace and underscores separate words
    .replace(/[^\p{L}\p{N}-]/gu, "") // drop everything else
    .replace(/-+/g, "-") // collapse runs of dashes
    .replace(/^-|-$/g, ""); // no dash at either end
}

/**
 * Formats a duration in milliseconds as a short human-readable string.
 *
 * @example formatDuration(3_723_000) // "1h 2m 3s"
 * @example formatDuration(125_000)   // "2m 5s"
 * @example formatDuration(42_000)    // "42s"
 *
 * Rounds to the nearest second. Hours are the largest unit ("25h 1m 1s").
 * @throws {RangeError} if `ms` is negative, NaN or infinite.
 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) {
    throw new RangeError(`duration must be a finite, non-negative number, got ${ms}`);
  }
  // Round once, up front, so a rounded-up second carries into minutes/hours.
  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

// YYYY-MM-DD, optionally followed by THH:mm[:ss[.sss]] and Z or ±HH:mm.
// Group 1 is the offset, when there is one.
const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

/**
 * Parses an ISO 8601 date ("2024-03-15") or date-time
 * ("2024-03-15T10:30:00Z", "2024-03-15T10:30:00+02:00") string. Returns null
 * when the input is not in one of those formats or is not a real calendar
 * date/time (e.g. "2024-02-30").
 *
 * A date-time without an offset is treated as UTC, like a date-only string,
 * so the result never depends on the machine's time zone.
 */
export function parseIsoDate(value: string): Date | null {
  const match = ISO_DATE.exec(value);
  if (!match) {
    return null; // explicit ISO formats only
  }

  // A date-time with no offset is treated as UTC, like a date-only string.
  const needsZ = value.includes("T") && match[1] === undefined;
  const date = new Date(needsZ ? `${value}Z` : value);
  if (Number.isNaN(date.getTime())) {
    return null; // out-of-range month, time or offset
  }

  // `new Date` rolls impossible days over (Feb 30 -> Mar 1): check the day survived.
  const day = value.slice(0, 10);
  if (new Date(day).toISOString().slice(0, 10) !== day) {
    return null;
  }
  return date;
}

/**
 * Splits an array into chunks of the given size. The last chunk may be
 * shorter.
 *
 * @example chunk([1, 2, 3, 4, 5], 2) // [[1, 2], [3, 4], [5]]
 * @throws {RangeError} if `size` is not a positive integer.
 */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError(`chunk size must be a positive integer, got ${size}`);
  }
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}
