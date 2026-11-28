import { z } from 'zod';

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_REGEX = /^\d{4}-\d{2}$/;

export const AttendanceStatusValues = [
  'WORKED',
  'SATURDAY_OT',
  'HALF_DAY',
  'FULL_LEAVE',
  'HOLIDAY',
] as const;

export type AttendanceStatus = (typeof AttendanceStatusValues)[number];

export const AttendanceActionValues = [
  'WORKED',
  'HOLIDAY',
  'FULL_LEAVE',
  'HALF_DAY',
] as const;

export type AttendanceAction = (typeof AttendanceActionValues)[number];

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be 80 characters or fewer'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address')
    .max(160, 'Email is too long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer'),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateSettingsSchema = z.object({
  weekdayRate: z.coerce
    .number()
    .finite()
    .min(0, 'Weekday rate cannot be negative')
    .max(100_000_000, 'Rate is out of range'),
  halfDayRate: z.coerce
    .number()
    .finite()
    .min(0, 'Half-day rate cannot be negative')
    .max(100_000_000, 'Rate is out of range'),
  saturdayOtRate: z.coerce
    .number()
    .finite()
    .min(0, 'Saturday OT rate cannot be negative')
    .max(100_000_000, 'Rate is out of range'),
  saturdayBonusRate: z.coerce
    .number()
    .finite()
    .min(0, 'Saturday bonus cannot be negative')
    .max(100_000_000, 'Rate is out of range'),
  currency: z
    .string()
    .trim()
    .min(1, 'Currency label is required')
    .max(10, 'Currency label must be 10 characters or fewer')
    .default('MMK'),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export const logAttendanceSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format'),
  action: z.enum(AttendanceActionValues),
  note: z
    .string()
    .trim()
    .max(240, 'Note must be 240 characters or fewer')
    .optional()
    .nullable(),
});

export type LogAttendanceInput = z.infer<typeof logAttendanceSchema>;

export const createPayoutSchema = z.object({
  payoutDate: z
    .string()
    .regex(DATE_REGEX, 'Payout date must be in YYYY-MM-DD format')
    .optional(),
  note: z
    .string()
    .trim()
    .max(240, 'Note must be 240 characters or fewer')
    .optional()
    .nullable(),
});

export type CreatePayoutInput = z.infer<typeof createPayoutSchema>;

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface SalarySettingDTO {
  id: string;
  userId: string;
  weekdayRate: number;
  halfDayRate: number;
  saturdayOtRate: number;
  saturdayBonusRate: number;
  currency: string;
  updatedAt: string;
}

export interface AttendanceLogDTO {
  id: string;
  userId: string;
  date: string;
  status: AttendanceStatus;
  weekdayRateSnap: number;
  halfDayRateSnap: number;
  saturdayOtRateSnap: number;
  saturdayBonusRateSnap: number;
  basePay: number;
  bonusPay: number;
  totalEarned: number;
  note: string | null;
  payoutId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UnsettledSummaryDTO {
  totalAmount: number;
  weekdayTotal: number;
  halfDayTotal: number;
  saturdayOtTotal: number;
  bonusTotal: number;
  workedDaysCount: number;
  halfDaysCount: number;
  saturdayOtCount: number;
  saturdayBonusCount: number;
  fullLeaveCount: number;
  holidayCount: number;
  totalLogsCount: number;
  startDate: string | null;
  endDate: string | null;
}

export interface PayoutRecordDTO {
  id: string;
  userId: string;
  payoutDate: string;
  startDate: string;
  endDate: string;
  totalAmount: number;
  weekdayTotal: number;
  halfDayTotal: number;
  saturdayOtTotal: number;
  bonusTotal: number;
  workedDaysCount: number;
  halfDaysCount: number;
  saturdayOtCount: number;
  saturdayBonusCount: number;
  fullLeaveCount: number;
  holidayCount: number;
  totalLogsCount: number;
  note: string | null;
  createdAt: string;
  attendanceLogs?: AttendanceLogDTO[];
}
