/**
 * Shared string, date and array helpers.
 */

/**
 * Turns a title into a URL-friendly slug.
 *
 * @example slugify("Hello World") // "hello-world"
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

/**
 * Formats a duration in milliseconds as a short human-readable string.
 *
 * @example formatDuration(3_723_000) // "1h 2m 3s"
 * @example formatDuration(125_000)   // "2m 5s"
 * @example formatDuration(42_000)    // "42s"
 */
export function formatDuration(ms: number): string {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);

  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds}s`;
}

/**
 * Parses an ISO 8601 date ("2024-03-15") or date-time
 * ("2024-03-15T10:30:00Z") string. Returns null when the input is not a
 * valid date.
 */
export function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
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
