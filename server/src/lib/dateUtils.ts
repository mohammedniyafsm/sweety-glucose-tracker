const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a YYYY-MM-DD string into a UTC-midnight Date, or returns null if invalid.
 */
export function parseIsoDateOnly(input: string): Date | null {
  if (!DATE_REGEX.test(input)) {
    return null;
  }

  const [yearStr, monthStr, dayStr] = input.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Formats a Date (assumed UTC date-only) as YYYY-MM-DD.
 */
export function formatIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Returns today's local calendar date as YYYY-MM-DD.
 */
export function getTodayIsoDate(): string {
  return new Date().toLocaleDateString("en-CA");
}
