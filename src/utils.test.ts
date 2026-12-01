import { describe, expect, it } from "vitest";
import { chunk, formatDuration, parseIsoDate, slugify } from "./utils";

describe("slugify", () => {
  it("lowercases and joins words with dashes", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  it("removes punctuation", () => {
    expect(slugify("What's new?")).toBe("whats-new");
  });

  // Bug: runs of dashes were kept ("hello---world").
  it("collapses separators into a single dash", () => {
    expect(slugify("Hello - World")).toBe("hello-world");
    expect(slugify("  Hello   World  ")).toBe("hello-world");
  });

  // Bug: dashes were left at the ends ("--foo--", "hello-").
  it("never starts or ends with a dash", () => {
    expect(slugify("--foo--")).toBe("foo");
    expect(slugify("Hello !")).toBe("hello");
  });

  // Bug: accents were kept ("café-déjà-vu"), which is not URL-friendly.
  it("removes accents", () => {
    expect(slugify("Café Déjà Vu")).toBe("cafe-deja-vu");
  });

  // Bug: underscores were deleted, gluing words together ("foobar").
  it("treats underscores as word separators", () => {
    expect(slugify("foo_bar")).toBe("foo-bar");
  });

  it("returns an empty string when nothing is left", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("formatDuration", () => {
  it("formats seconds", () => {
    expect(formatDuration(42_000)).toBe("42s");
  });

  it("formats minutes and seconds", () => {
    expect(formatDuration(125_000)).toBe("2m 5s");
  });

  // Bug A: no hours; the documented example returned "62m 3s".
  it("formats hours, minutes and seconds", () => {
    expect(formatDuration(3_723_000)).toBe("1h 2m 3s");
    expect(formatDuration(3_600_000)).toBe("1h 0m 0s");
  });

  it("uses hours as the largest unit", () => {
    expect(formatDuration(90_061_000)).toBe("25h 1m 1s");
  });

  // Bug B: seconds were rounded on their own, producing "60s" and "1m 60s".
  it("carries rounded-up seconds into the next unit", () => {
    expect(formatDuration(59_600)).toBe("1m 0s");
    expect(formatDuration(119_500)).toBe("2m 0s");
    expect(formatDuration(3_599_500)).toBe("1h 0m 0s");
  });

  it("rounds sub-second durations to the nearest second", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(499)).toBe("0s");
    expect(formatDuration(500)).toBe("1s");
  });

  // Bug C: returned "-1m -5s", "NaNm NaNs" and "Infinitym NaNs".
  it("throws for negative, NaN or infinite input", () => {
    expect(() => formatDuration(-5_000)).toThrow(RangeError);
    expect(() => formatDuration(Number.NaN)).toThrow(RangeError);
    expect(() => formatDuration(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe("parseIsoDate", () => {
  it("parses a UTC date-time", () => {
    expect(parseIsoDate("2024-03-15T10:30:00Z")?.toISOString()).toBe(
      "2024-03-15T10:30:00.000Z",
    );
  });

  it("returns null for invalid input", () => {
    expect(parseIsoDate("not a date")).toBeNull();
  });

  it("parses a date-only string as UTC midnight", () => {
    expect(parseIsoDate("2024-03-15")?.toISOString()).toBe(
      "2024-03-15T00:00:00.000Z",
    );
  });

  it("parses offsets, milliseconds and minute-only times", () => {
    expect(parseIsoDate("2024-03-15T10:30:00+02:00")?.toISOString()).toBe(
      "2024-03-15T08:30:00.000Z",
    );
    expect(parseIsoDate("2024-03-15T10:30:00.123Z")?.toISOString()).toBe(
      "2024-03-15T10:30:00.123Z",
    );
    expect(parseIsoDate("2024-03-15T10:30Z")?.toISOString()).toBe(
      "2024-03-15T10:30:00.000Z",
    );
  });

  // Bug A: impossible days rolled over into the next month (Feb 30 -> Mar 1).
  it("returns null for days that do not exist", () => {
    expect(parseIsoDate("2024-02-30")).toBeNull();
    expect(parseIsoDate("2023-02-29")).toBeNull();
    expect(parseIsoDate("2024-04-31")).toBeNull();
  });

  it("applies the leap-year rules (every 4 years, not 100, but 400)", () => {
    expect(parseIsoDate("2024-02-29")?.toISOString()).toBe(
      "2024-02-29T00:00:00.000Z",
    );
    expect(parseIsoDate("2000-02-29")).not.toBeNull();
    expect(parseIsoDate("1900-02-29")).toBeNull();
    expect(parseIsoDate("0000-02-29")).not.toBeNull();
  });

  it("returns null for out-of-range months and times", () => {
    expect(parseIsoDate("2024-13-01")).toBeNull();
    expect(parseIsoDate("2024-00-10")).toBeNull();
    expect(parseIsoDate("2024-03-15T25:00:00Z")).toBeNull();
    expect(parseIsoDate("2024-03-15T10:60:00Z")).toBeNull();
    expect(parseIsoDate("2024-03-15T10:30:60Z")).toBeNull();
    expect(parseIsoDate("2024-03-15T10:30:00+25:00")).toBeNull();
  });

  // Bug B: an offset-less date-time was read in the machine's local zone.
  // vitest.config.ts runs the tests in America/Sao_Paulo to expose this.
  it("treats a date-time without an offset as UTC", () => {
    expect(new Date(2024, 0, 1).getTimezoneOffset()).not.toBe(0); // guard: really off-UTC
    expect(parseIsoDate("2024-03-15T10:30:00")?.toISOString()).toBe(
      "2024-03-15T10:30:00.000Z",
    );
  });

  // Bug C: only the "YYYY-MM-DD" prefix was checked, so non-ISO forms got through.
  it("returns null for strings that are not ISO 8601", () => {
    expect(parseIsoDate("2024-03-15 10:30")).toBeNull();
    expect(parseIsoDate("2024-03-15garbage")).toBeNull();
    expect(parseIsoDate(" 2024-03-15")).toBeNull();
    expect(parseIsoDate("2024-3-5")).toBeNull();
  });
});

describe("chunk", () => {
  it("splits an array into chunks", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("returns an empty array for empty input", () => {
    expect(chunk([], 3)).toEqual([]);
  });

  it("returns a single chunk when size >= length", () => {
    expect(chunk([1, 2, 3], 3)).toEqual([[1, 2, 3]]);
    expect(chunk([1, 2, 3], 10)).toEqual([[1, 2, 3]]);
  });

  // Bug: the loop index never advances, so this used to run forever.
  it("throws for a size of zero or less", () => {
    expect(() => chunk([1, 2, 3], 0)).toThrow(RangeError);
    expect(() => chunk([1, 2, 3], -1)).toThrow(RangeError);
  });

  // Bug: used to return [[1], [2, 3]] for 1.5 and [[]] for NaN.
  it("throws for a size that is not an integer", () => {
    expect(() => chunk([1, 2, 3], 1.5)).toThrow(RangeError);
    expect(() => chunk([1, 2, 3], Number.NaN)).toThrow(RangeError);
  });
});
