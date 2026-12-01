import { describe, expect, it } from "vitest";
import { chunk, formatDuration, parseIsoDate, slugify } from "./utils";

describe("slugify", () => {
  it("lowercases and joins words with dashes", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  it("removes punctuation", () => {
    expect(slugify("What's new?")).toBe("whats-new");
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
