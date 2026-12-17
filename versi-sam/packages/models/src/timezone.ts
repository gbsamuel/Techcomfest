/**
 * Helpers for displaying timestamptz values in Asia/Jakarta (WIB).
 */
export const JAKARTA_TIMEZONE = 'Asia/Jakarta';

/**
 * Formats a Date or ISO timestamp into YYYY-MM-DD in Asia/Jakarta.
 */
export function getJakartaDateString(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date input');
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date or ISO timestamp into HH.MM WIB in Asia/Jakarta.
 */
export function formatJakartaTime(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date input');
  }

  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}.${minute}`;
}
