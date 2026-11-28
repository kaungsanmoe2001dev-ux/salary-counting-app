export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseDateUTC(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysUTC(dateStr: string, days: number): string {
  const dt = parseDateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateUTC(dt);
}

/**
 * Returns 0 = Sunday, 1 = Monday, ..., 6 = Saturday
 */
export function getDayOfWeek(dateStr: string): number {
  return parseDateUTC(dateStr).getUTCDay();
}

export interface WeekBounds {
  dayOfWeek: number;
  monday: string;
  friday: string;
  saturday: string;
  isMondayToFriday: boolean;
  isSaturday: boolean;
  isSunday: boolean;
}

/**
 * Calendar week is Monday through Saturday.
 * For Monday-Saturday (dayOfWeek 1..6), computes the exact Monday, Friday, and Saturday dates.
 */
export function getCalendarWeekBounds(dateStr: string): WeekBounds {
  const dayOfWeek = getDayOfWeek(dateStr);
  const isSunday = dayOfWeek === 0;
  const isSaturday = dayOfWeek === 6;
  const isMondayToFriday = dayOfWeek >= 1 && dayOfWeek <= 5;

  // Offset from Monday: Mon=0, Tue=-1, ..., Sat=-5, Sun=-6
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDaysUTC(dateStr, offsetToMonday);
  const friday = addDaysUTC(monday, 4);
  const saturday = addDaysUTC(monday, 5);

  return {
    dayOfWeek,
    monday,
    friday,
    saturday,
    isMondayToFriday,
    isSaturday,
    isSunday,
  };
}

export function getMonthDateRange(monthStr: string): {
  startDate: string;
  endDate: string;
} {
  const [year, month] = monthStr.split('-').map(Number);
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));
  return {
    startDate: formatDateUTC(firstDay),
    endDate: formatDateUTC(lastDay),
  };
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
