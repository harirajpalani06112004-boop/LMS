/**
 * Utility functions for robust date-time conversions between
 * HTML5 <input type="datetime-local">, backend UTC ISO-8601 strings,
 * and user-friendly localized displays.
 */

/**
 * Converts any UTC ISO string or timestamp from the backend into
 * "YYYY-MM-DDTHH:mm" format in the user's LOCAL browser timezone,
 * suitable for populating <input type="datetime-local" />.
 */
export const toLocalDatetimeInput = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

/**
 * Converts a datetime-local input string ("YYYY-MM-DDTHH:mm") into a
 * true UTC ISO-8601 string (e.g. "2026-09-25T10:00:00.000Z") for API payloads.
 * Prevents UTC-offset drift between client and backend.
 */
export const toUtcIsoString = (inputVal?: string | null): string => {
  if (!inputVal) return '';

  // If already an ISO string with UTC 'Z' or timezone offset (+05:30 / -04:00)
  if (inputVal.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(inputVal)) {
    const d = new Date(inputVal);
    return isNaN(d.getTime()) ? inputVal : d.toISOString();
  }

  // Parse naive "YYYY-MM-DDTHH:mm" as local time
  const d = new Date(inputVal);
  if (isNaN(d.getTime())) return inputVal;

  return d.toISOString();
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats a date string into a strict "Date Mon Year" representation
 * (e.g. "25 Sep 2026").
 */
export const formatDisplayDate = (dateStr?: string | Date | number | null): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(d.getDate());
  const month = MONTH_NAMES[d.getMonth()];
  const year = d.getFullYear();

  return `${day} ${month} ${year}`;
};

/**
 * Formats a date string into a friendly localized 12-hour time representation
 * (e.g. "10:30 AM").
 */
export const formatDisplayTime = (
  dateStr?: string | Date | number | null,
  options?: Intl.DateTimeFormatOptions
): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';

  return d.toLocaleTimeString(
    [],
    options || {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }
  );
};

/**
 * Formats a date string into "Date Mon Year, Time" representation
 * (e.g. "25 Sep 2026, 10:30 AM").
 */
export const formatDisplayDateTime = (dateStr?: string | Date | number | null): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';

  const datePart = formatDisplayDate(dateStr);
  const timePart = formatDisplayTime(dateStr);

  return `${datePart}, ${timePart}`;
};

/**
 * Returns today's date as YYYY-MM-DD (UTC date-only, matching backend date strings).
 */
export const getTodayDateInput = (): string => {
  return new Date().toISOString().split('T')[0];
};

/**
 * Adds a number of days to a YYYY-MM-DD string and returns YYYY-MM-DD.
 */
export const addDaysToDateInput = (startDateStr: string, days: number): string => {
  const clean = (startDateStr || getTodayDateInput()).slice(0, 10);
  const base = new Date(`${clean}T00:00:00.000Z`);
  const valid = isNaN(base.getTime()) ? new Date() : base;
  const safeDays = Number.isFinite(days) && days > 0 ? days : 1;
  return new Date(valid.getTime() + safeDays * 86400000).toISOString().split('T')[0];
};

/**
 * Calculates whole-day difference between two YYYY-MM-DD strings (minimum 1).
 */
export const diffDaysBetweenInputs = (startDateStr?: string | null, endDateStr?: string | null): number => {
  if (!startDateStr || !endDateStr) return 0;
  const start = new Date(`${String(startDateStr).slice(0, 10)}T00:00:00.000Z`);
  const end = new Date(`${String(endDateStr).slice(0, 10)}T00:00:00.000Z`);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
};
