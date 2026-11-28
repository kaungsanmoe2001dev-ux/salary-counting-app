import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AttendanceLogDTO, AttendanceStatus } from '../../shared/schemas';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(amount: number, currency = 'MMK'): string {
  const rounded = Math.round(amount * 100) / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
  return `${formatted} ${currency}`;
}

export function formatPlainNumber(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

export function getTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthHeading(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateReadable(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function getDayOfWeekUTC(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysUTC(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function getWeekMonToSatBounds(dateStr: string): {
  monday: string;
  friday: string;
  saturday: string;
} {
  const dow = getDayOfWeekUTC(dateStr);
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const monday = addDaysUTC(dateStr, offsetToMonday);
  return {
    monday,
    friday: addDaysUTC(monday, 4),
    saturday: addDaysUTC(monday, 5),
  };
}

export interface CalendarCell {
  date: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  dayOfWeek: number; // 0=Sun..6=Sat
}

/**
 * Builds a Monday-first 6-week (or 5-week) calendar grid for YYYY-MM.
 */
export function buildMondayFirstCalendarGrid(monthStr: string): CalendarCell[] {
  const [y, m] = monthStr.split('-').map(Number);
  const firstOfMonth = `${y}-${String(m).padStart(2, '0')}-01`;
  const firstDow = getDayOfWeekUTC(firstOfMonth);
  // Monday-first offset: Mon(1)->0, Tue(2)->1, ..., Sat(6)->5, Sun(0)->6
  const leadingDays = firstDow === 0 ? 6 : firstDow - 1;
  const gridStart = addDaysUTC(firstOfMonth, -leadingDays);

  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const totalSlots = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalSlots; i++) {
    const date = addDaysUTC(gridStart, i);
    const [, cm, cd] = date.split('-').map(Number);
    cells.push({
      date,
      dayNumber: cd,
      inCurrentMonth: cm === m,
      dayOfWeek: getDayOfWeekUTC(date),
    });
  }
  return cells;
}

export const STATUS_META: Record<
  AttendanceStatus,
  {
    label: string;
    shortLabel: string;
    cellClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  WORKED: {
    label: 'Worked',
    shortLabel: 'Worked',
    cellClass: 'bg-emerald-50/90 border-emerald-200 hover:border-emerald-400',
    dotClass: 'bg-emerald-600',
    textClass: 'text-emerald-800',
  },
  SATURDAY_OT: {
    label: 'Saturday OT',
    shortLabel: 'Sat OT',
    cellClass: 'bg-indigo-50/90 border-indigo-200 hover:border-indigo-400',
    dotClass: 'bg-indigo-600',
    textClass: 'text-indigo-800',
  },
  HALF_DAY: {
    label: 'Half-Day Leave',
    shortLabel: 'Half Day',
    cellClass: 'bg-amber-50/90 border-amber-200 hover:border-amber-400',
    dotClass: 'bg-amber-600',
    textClass: 'text-amber-800',
  },
  FULL_LEAVE: {
    label: 'Full Leave',
    shortLabel: 'Leave',
    cellClass: 'bg-rose-50/90 border-rose-200 hover:border-rose-400',
    dotClass: 'bg-rose-600',
    textClass: 'text-rose-800',
  },
  HOLIDAY: {
    label: 'Holiday / Off-Day',
    shortLabel: 'Holiday',
    cellClass: 'bg-slate-100 border-slate-300 hover:border-slate-400',
    dotClass: 'bg-slate-500',
    textClass: 'text-slate-700',
  },
};

export function checkWeekBonusEligibilityFromLogs(
  dateStr: string,
  logsByDate: Map<string, AttendanceLogDTO>
): { eligible: boolean; disqualifyingDates: string[] } {
  const { monday, friday } = getWeekMonToSatBounds(dateStr);
  const disqualifyingDates: string[] = [];
  for (let i = 0; i < 5; i++) {
    const d = addDaysUTC(monday, i);
    if (d > friday) break;
    const log = logsByDate.get(d);
    if (log && (log.status === 'FULL_LEAVE' || log.status === 'HALF_DAY')) {
      disqualifyingDates.push(d);
    }
  }
  return {
    eligible: disqualifyingDates.length === 0,
    disqualifyingDates,
  };
}
