import { getCurrentCongress } from '../../shared/congressCalendar.js';
export { getCurrentCongress, getCurrentCongressForDate } from '../../shared/congressCalendar.js';

/** Lowest Congress backfilled by the historical-chamber feature (E6 cherry-pick). */
export const CONGRESS_MIN = 93;

/** Earliest Congress shown in bill/history browse surfaces (107th = 2001-2003). */
export const BILL_CONGRESS_MIN = 107;

/** Start date for the 107th Congress, used to keep all-Congress bill search in range. */
export const BILL_ARCHIVE_START_DATE = '2001-01-03';

/**
 * The 119th Congress began on January 3, 2025. Every Congress before/after
 * is +/- 2 years from this anchor.
 */
const ANCHOR_CONGRESS = 119;
const ANCHOR_START_YEAR = 2025;

export class InvalidCongressError extends Error {
  readonly param: unknown;
  constructor(param: unknown, message: string) {
    super(message);
    this.name = 'InvalidCongressError';
    this.param = param;
  }
}

/**
 * Parses a Congress value from a URL param / user input / API arg.
 *
 * Accepts:
 *   - integers in [CONGRESS_MIN, getCurrentCongress(now)]
 *   - numeric strings of the same
 *
 * Throws InvalidCongressError on:
 *   - null / undefined / empty string
 *   - non-numeric strings
 *   - floats / non-integers
 *   - out-of-range integers
 *
 * Use this at every entry point (route param, query string, public service
 * function) so the rest of the codebase can assume Congress is a valid int.
 */
export function parseCongressParam(value: unknown, now = new Date()): number {
  if (value === null || value === undefined || value === '') {
    throw new InvalidCongressError(value, 'Congress is required');
  }

  let n: number;
  if (typeof value === 'number') {
    n = value;
  } else if (typeof value === 'string') {
    // Reject leading-zero strings and floats; accept "119" but not "119.0" / "119abc".
    if (!/^-?\d+$/.test(value)) {
      throw new InvalidCongressError(value, `Congress must be an integer; got "${value}"`);
    }
    n = parseInt(value, 10);
  } else {
    throw new InvalidCongressError(
      value,
      `Congress must be a number or numeric string; got ${typeof value}`
    );
  }

  if (!Number.isInteger(n)) {
    throw new InvalidCongressError(value, `Congress must be an integer; got ${n}`);
  }
  const max = getCurrentCongress(now);
  if (n < CONGRESS_MIN || n > max) {
    throw new InvalidCongressError(
      value,
      `Congress ${n} is out of range; valid range is ${CONGRESS_MIN}-${max}`
    );
  }
  return n;
}

/**
 * Returns the calendar start year of a Congress.
 * Example: getCongressStartYear(119) → 2025.
 */
export function getCongressStartYear(congress: number): number {
  return ANCHOR_START_YEAR + 2 * (congress - ANCHOR_CONGRESS);
}

/**
 * Returns the calendar end year of a Congress (the year the next Congress starts).
 * Example: getCongressEndYear(119) → 2027.
 */
export function getCongressEndYear(congress: number): number {
  return getCongressStartYear(congress) + 2;
}

/**
 * Human-readable Congress label.
 * Example: formatCongressLabel(119) → "119th Congress (2025-2027)"
 */
export function formatCongressLabel(congress: number): string {
  const start = getCongressStartYear(congress);
  const end = getCongressEndYear(congress);
  return `${formatOrdinal(congress)} Congress (${start}-${end})`;
}

function formatOrdinal(n: number): string {
  const lastTwo = n % 100;
  const lastOne = n % 10;
  // 11, 12, 13 → th; otherwise 1st/2nd/3rd
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  if (lastOne === 1) return `${n}st`;
  if (lastOne === 2) return `${n}nd`;
  if (lastOne === 3) return `${n}rd`;
  return `${n}th`;
}
