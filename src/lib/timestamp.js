// Accepts UTC ISO-8601 timestamps with either `Z` or `+00:00` / `-00:00`
// (and optional fractional seconds), matching the backend HTTP contracts.
const UTC_ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]00:00)$/;

/**
 * Parses a UTC ISO-8601 timestamp string (`Z` or `+00:00`/`-00:00`) into a Date.
 * Rejects numbers, non-UTC offsets, invalid calendar dates (e.g. Feb 30), and
 * malformed strings instead of letting `new Date()` coerce them.
 * @param {unknown} value
 * @returns {Date | null}
 */
export function parseUtcIsoTimestamp(value) {
  if (typeof value !== 'string') return null;
  const match = UTC_ISO_TIMESTAMP_RE.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return null;
  }
  return date;
}

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isUtcIsoTimestamp(value) {
  return parseUtcIsoTimestamp(value) !== null;
}
