/**
 * Date & Time Utilities for Indian Standard Time (IST / Asia/Kolkata)
 * Ensures all UTC timestamps from MySQL database display accurately in IST.
 */

/**
 * Parses any database timestamp safely as UTC and returns a JavaScript Date object.
 * Automatically handles MySQL raw strings ("YYYY-MM-DD HH:mm:ss") by appending 'Z'
 * so browsers parse them as UTC rather than naive local time.
 */
export function parseDbDate(dateStr?: string | number | Date | null): Date | null {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;
  if (typeof dateStr === 'number') {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  }
  const clean = String(dateStr).trim();
  if (!clean) return null;

  // If no timezone specifier, treat MySQL UTC string as UTC
  const iso = clean.endsWith('Z') || clean.includes('+') ? clean : clean.replace(' ', 'T') + 'Z';
  const parsed = new Date(iso);
  return isNaN(parsed.getTime()) ? new Date(clean) : parsed;
}

/**
 * Formats a date & time in Indian Standard Time (IST).
 * Example: "16 Nov 2026, 11:58 am"
 */
export function formatDateTimeIST(
  dateStr?: string | number | Date | null,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = parseDbDate(dateStr);
  if (!d || isNaN(d.getTime())) return '—';

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    ...options,
  };

  return d.toLocaleString('en-IN', defaultOptions);
}

/**
 * Formats full date, time, and seconds in Indian Standard Time (IST).
 * Example: "16/11/2026, 11:58:12 am" (ideal for detail modals & audit records)
 */
export function formatFullDateTimeIST(dateStr?: string | number | Date | null): string {
  const d = parseDbDate(dateStr);
  if (!d || isNaN(d.getTime())) return '—';

  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

/**
 * Formats date only in Indian Standard Time (IST).
 * Example: "16 Nov 2026"
 */
export function formatDateIST(
  dateStr?: string | number | Date | null,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = parseDbDate(dateStr);
  if (!d || isNaN(d.getTime())) return '—';

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  };

  return d.toLocaleDateString('en-IN', defaultOptions);
}

/**
 * Calculates exact integer age in years from a DOB string (e.g. "YYYY-MM-DD").
 * Returns null if the DOB is missing or invalid.
 */
export function calculateAge(dobString?: string | null): number | null {
  if (!dobString || typeof dobString !== 'string') return null;
  const clean = dobString.trim();
  if (!clean) return null;

  let birthYear: number;
  let birthMonth: number;
  let birthDay: number;

  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    birthYear = parseInt(isoMatch[1], 10);
    birthMonth = parseInt(isoMatch[2], 10);
    birthDay = parseInt(isoMatch[3], 10);
  } else {
    const d = new Date(clean);
    if (isNaN(d.getTime())) return null;
    birthYear = d.getFullYear();
    birthMonth = d.getMonth() + 1;
    birthDay = d.getDate();
  }

  const now = new Date();
  let age = now.getFullYear() - birthYear;
  const monthDiff = now.getMonth() + 1 - birthMonth;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birthDay)) {
    age--;
  }
  return age >= 0 ? age : null;
}

export const RPL_TOURNAMENT_DATES = [
  { value: '2026-12-25', label: '25 Dec 2026' },
  { value: '2026-12-26', label: '26 Dec 2026' },
  { value: '2026-12-27', label: '27 Dec 2026' },
] as const;

const ALLOWED_DATE_SET = new Set<string>(RPL_TOURNAMENT_DATES.map((d) => d.value));

/**
 * Validates that a date or date-time string falls strictly on Dec 25, 26, or 27, 2026.
 */
export function isAllowedTournamentDate(dateTimeStr?: string | null): boolean {
  if (!dateTimeStr || typeof dateTimeStr !== 'string') return false;
  const datePart = dateTimeStr.trim().slice(0, 10);
  return ALLOWED_DATE_SET.has(datePart);
}
