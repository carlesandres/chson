// The forms the schema's `date` and `date-time` formats accept, including any one
// whitespace character between date and time. The schema also checks the calendar
// (no 2026-02-30), so callers validate against it first.
const DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[Tt\s](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(?:[Zz]|([+-])(\d{2})(?::?(\d{2}))?))?$/;

/**
 * Reads a `publicationDate` or `updated` value the schema has already accepted.
 * @param {string} value
 * @returns {{ calendarDate: string, instant: { seconds: number, leap: boolean, fraction: string } | null } | null}
 *   `instant` is null for a plain date; the result is null when the value has neither form.
 *   A leap second (:60) is kept as second :59 with `leap` set, so it stays before the next minute.
 */
export function parseDocumentDate(value) {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;

  const [, year, month, day, hours, minutes, seconds, fraction = "", sign, offsetHours = "0", offsetMinutes = "0"] =
    match;
  const calendarDate = `${year}-${month}-${day}`;
  if (hours === undefined) return { calendarDate, instant: null };

  // setUTCFullYear, unlike Date.UTC, keeps years 0–99 as written.
  const date = new Date(0);
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  const leap = seconds === "60";
  date.setUTCHours(Number(hours), Number(minutes), leap ? 59 : Number(seconds), 0);
  const offsetSeconds = (Number(offsetHours) * 60 + Number(offsetMinutes)) * 60 * (sign === "-" ? -1 : 1);

  return {
    calendarDate,
    instant: { seconds: date.getTime() / 1000 - offsetSeconds, leap, fraction: fraction.replace(/0+$/, "") },
  };
}

/**
 * Orders two document dates. When both are date-times it compares the instants;
 * when at least one is a plain date it compares only the written calendar dates,
 * so the same day is always equal.
 * @returns {number | null} negative when `a` is earlier, 0 when equal, positive when later,
 *   null when either value cannot be read
 */
export function compareDocumentDates(a, b) {
  const left = parseDocumentDate(a);
  const right = parseDocumentDate(b);
  if (!left || !right) return null;

  if (left.instant && right.instant) {
    const bySeconds = left.instant.seconds - right.instant.seconds;
    if (bySeconds !== 0) return bySeconds;
    if (left.instant.leap !== right.instant.leap) return left.instant.leap ? 1 : -1;
    const length = Math.max(left.instant.fraction.length, right.instant.fraction.length);
    return compareStrings(left.instant.fraction.padEnd(length, "0"), right.instant.fraction.padEnd(length, "0"));
  }
  return compareStrings(left.calendarDate, right.calendarDate);
}

/** Orders strings of digits that have the same length. */
function compareStrings(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Checks that `updated` is not earlier than `publicationDate`, which JSON Schema
 * cannot do because it never compares two fields. Both must already be valid dates.
 * @param {string} publicationDate
 * @param {string} updated
 * @returns {string[]} problems, empty when the order is valid
 */
export function checkUpdated(publicationDate, updated) {
  const order = compareDocumentDates(updated, publicationDate);
  if (order === null || order >= 0) return [];
  return [`must not be earlier than publicationDate "${publicationDate}", found "${updated}"`];
}
