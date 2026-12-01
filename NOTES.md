# Review of the AI-written helpers (`src/utils.ts`)

**Summary:** the 8 original tests passed, but all four helpers had real bugs. One could hang the process (`chunk` with size 0). One got its own documented example wrong (`formatDuration`). One quietly returned the wrong date (`parseIsoDate("2024-02-30")` gave March 1). The tests passed because they only covered the easy cases.

Every fix is its own commit, with tests that fail on the original code and pass after the fix. Run `git log` to see the steps.

## How I checked the AI's work

1. **Checked the download before running it.** I listed the zip without extracting it: 6 text files, no binaries, no path traversal. I read every file. I checked `package.json` for install hooks and confirmed every package in `package-lock.json` comes from `registry.npmjs.org` with an integrity hash. Only `esbuild` and `fsevents` have install scripts, and both are expected. I installed with `npm install --ignore-scripts`.
2. **Committed the starter code untouched** (`7c5ef91`), so every later change can be seen in a diff.
3. **Treated the JSDoc as the spec, not the tests.** Passing tests only show that the tests agree with the code. Reading each docstring against its implementation found the first bug right away: `formatDuration` promises `"1h 2m 3s"` but never calculates hours.
4. **Ran edge cases against the original code** instead of guessing what it would do:
   - numbers: 0, boundaries (59.5 s, 1 h), negative, `NaN`, `Infinity`, non-integers
   - strings: only punctuation, leading/trailing/repeated separators, accents, underscores
   - dates: Feb 30, Apr 31, Feb 29 in leap and non-leap years (including the 100/400-year rules), month 13, 25:00, `:60`, trailing junk, a space instead of `T`, offsets, milliseconds, no offset
   - **time zones:** I ran the probes in `America/Sao_Paulo`. Date code that's only tested in UTC hides bugs, and this caught the local-time bug in `parseIsoDate`, which wasn't obvious from reading the code.
5. **Test first for each fix:** I wrote the test, watched it fail on the original code (output recorded below), fixed the code, and watched it pass. For `chunk(…, 0)` the "failure" is a hang: I killed the run after 3 seconds.
6. **Checked my own fixes as hard as the AI's.** My first `parseIsoDate` fix had hand-written range checks and a leap-year table. Testing `new Date` directly showed it already rejects bad times and offsets. The only thing it gets wrong is rolling over days that don't exist. I replaced about 30 lines with about 10 (a round-trip check) and kept the same tests.
7. **Final check:** 28/28 tests pass in both `America/Sao_Paulo` and `TZ=UTC`, and `tsc --noEmit` (strict) is clean.

Tools: Vitest, `tsc`, Node 22. I used an AI assistant (Claude Code) to run probes and draft code and tests. I reviewed every result and made the design decisions listed below.

## Problems found and fixed

| # | Function | Problem | Original output | Severity |
|---|---|---|---|---|
| 1 | `chunk` | A size of 0 or negative never moves the loop forward, so it **runs forever** | `chunk(x, 0)` hangs | High |
| 2 | `chunk` | Fractional or `NaN` sizes give wrong results silently | `1.5` → `[[1],[2,3]]`, `NaN` → `[[]]` | Medium |
| 3 | `formatDuration` | **No hours**, so its own documented example is wrong | `3_723_000` → `"62m 3s"` (docs: `"1h 2m 3s"`) | High |
| 4 | `formatDuration` | Seconds are rounded on their own, so 60 seconds can appear | `59_600` → `"60s"`, `119_500` → `"1m 60s"` | Medium |
| 5 | `formatDuration` | No input validation | `-5000` → `"-1m -5s"`, `NaN` → `"NaNm NaNs"` | Medium |
| 6 | `parseIsoDate` | **Accepts dates that don't exist** and returns a different date | `"2024-02-30"` → 2024-03-01 | High |
| 7 | `parseIsoDate` | A date-time with no offset is read in the **machine's local time zone** | `"2024-03-15T10:30:00"` → `13:30Z` in São Paulo | Medium |
| 8 | `parseIsoDate` | The regex only checks the prefix, so non-ISO strings get through | `"2024-03-15 10:30"` accepted | Low |
| 9 | `slugify` | Repeated dashes aren't merged, and dashes are left at the ends | `"Hello - World"` → `"hello---world"`, `"--foo--"` unchanged | Medium |
| 10 | `slugify` | Accents kept, so the slug isn't URL-friendly | `"Café Déjà Vu"` → `"café-déjà-vu"` | Low |
| 11 | `slugify` | Underscores deleted, which glues words together | `"foo_bar"` → `"foobar"` | Low |
| 12 | tests | Only easy cases: no boundaries, invalid input, time zones, or the hours example | 8/8 passed with all of the above | — |

## Fixes and decisions

- **`chunk`:** throws `RangeError` unless `size` is a positive integer. Throwing is better than silently correcting the value, because size 0 is a mistake in the calling code and the caller should find out.
- **`formatDuration`:** rounds **once** to whole seconds, then splits into h/m/s, so a rounded-up second carries into the next unit. Negative, `NaN` and `Infinity` throw `RangeError`.
  - Kept `Math.round` (nearest second), as the original code intended. `Math.floor` (stopwatch style) would also be defensible, and the docs don't say which.
  - Inner zero units are shown, matching the documented format: `"1h 0m 0s"`, `"2m 0s"`.
  - Hours are the largest unit (`"25h 1m 1s"`). The docs don't mention days.
- **`parseIsoDate`:**
  - **Explicit ISO formats only:** a full-string regex for `YYYY-MM-DD[THH:mm[:ss[.sss]][Z|±HH:mm]]`. Spaces, junk and unpadded dates return `null`.
  - **A date-time with no offset is treated as UTC**, like a date-only string, so the result is the same on every server.
  - **Rejecting impossible days:** `new Date` rolls them over, so the function checks that the parsed day matches the input day. This handles leap years (2024 and 2000 valid; 2023 and 1900 not) without a hand-written calendar.
  - `T24:00:00` is accepted as midnight of the next day, which ISO 8601 allows.
  - `vitest.config.ts` runs the tests in `America/Sao_Paulo`, with a guard inside the test, so the time-zone bug can't hide on a UTC CI machine.
- **`slugify`:** NFKD-normalize and strip accent marks, lowercase, turn whitespace and `_` into `-`, drop all other punctuation, merge repeated dashes and trim dashes from the ends. Non-Latin letters are still kept, as in the original.

## Not changed (known limitations)

- `slugify` doesn't transliterate letters that don't decompose (`ß`, `ø`, `æ`) and doesn't limit length. That would need a lookup table or a library, which is beyond what the docs promise.
- `parseIsoDate` doesn't accept other ISO 8601 forms (week dates, `2024-03`, basic format `20240315`). The docs only promise `YYYY-MM-DD` and date-time.

## How to run

Node 22.12+: `npm install`, then `npm test`. Run `npx tsc --noEmit` for type checking.
