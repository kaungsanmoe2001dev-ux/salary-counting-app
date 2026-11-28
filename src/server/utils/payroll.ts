import type { Prisma } from '@prisma/client';
import type {
  AttendanceAction,
  AttendanceStatus,
  UnsettledSummaryDTO,
} from '../../shared/schemas.ts';
import { getCalendarWeekBounds } from './date.ts';

export interface RateSnapshot {
  weekdayRate: number;
  halfDayRate: number;
  saturdayOtRate: number;
  saturdayBonusRate: number;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function resolveStatusAndBasePay(
  dateStr: string,
  action: AttendanceAction,
  rates: RateSnapshot
): { status: AttendanceStatus; basePay: number } {
  const { isMondayToFriday, isSaturday, isSunday } =
    getCalendarWeekBounds(dateStr);

  if (isSunday) {
    if (action === 'HOLIDAY') {
      return { status: 'HOLIDAY', basePay: 0 };
    }
    throw new Error(
      'Sunday is a rest day. Only Holiday / Off-Day can be marked on Sundays.'
    );
  }

  if (isSaturday) {
    if (action === 'WORKED') {
      return {
        status: 'SATURDAY_OT',
        basePay: roundMoney(rates.saturdayOtRate),
      };
    }
    if (action === 'HOLIDAY') {
      return { status: 'HOLIDAY', basePay: 0 };
    }
    throw new Error(
      'On Saturdays, choose Worked (Saturday OT) or Holiday / Off-Day.'
    );
  }

  // Monday - Friday
  if (isMondayToFriday) {
    switch (action) {
      case 'WORKED':
        return { status: 'WORKED', basePay: roundMoney(rates.weekdayRate) };
      case 'HALF_DAY':
        return { status: 'HALF_DAY', basePay: roundMoney(rates.halfDayRate) };
      case 'FULL_LEAVE':
        return { status: 'FULL_LEAVE', basePay: 0 };
      case 'HOLIDAY':
        return { status: 'HOLIDAY', basePay: 0 };
    }
  }

  throw new Error('Invalid date for attendance logging');
}

/**
 * Evaluates whether a given Mon-Sat calendar week qualifies for the Saturday
 * attendance bonus (ZERO FULL_LEAVE and ZERO HALF_DAY logs in Mon-Fri).
 * Holidays do NOT disqualify the bonus.
 * If the Saturday log exists and is still unsettled (payoutId === null),
 * dynamically updates its bonusPay and totalEarned using its own saturdayBonusRateSnap.
 */
export async function recalculateWeekSaturdayBonus(
  tx: Prisma.TransactionClient,
  userId: string,
  dateStr: string
): Promise<{
  eligible: boolean;
  disqualifyingDates: string[];
  updatedSaturdayLogId: string | null;
}> {
  const bounds = getCalendarWeekBounds(dateStr);
  if (bounds.isSunday) {
    return {
      eligible: false,
      disqualifyingDates: [],
      updatedSaturdayLogId: null,
    };
  }

  const weekdayLeaves = await tx.attendanceLog.findMany({
    where: {
      userId,
      date: {
        gte: bounds.monday,
        lte: bounds.friday,
      },
      status: {
        in: ['FULL_LEAVE', 'HALF_DAY'],
      },
    },
    select: {
      date: true,
    },
    orderBy: {
      date: 'asc',
    },
  });

  const eligible = weekdayLeaves.length === 0;
  const disqualifyingDates = weekdayLeaves.map((l) => l.date);

  const saturdayLog = await tx.attendanceLog.findUnique({
    where: {
      userId_date: {
        userId,
        date: bounds.saturday,
      },
    },
  });

  if (
    !saturdayLog ||
    saturdayLog.status !== 'SATURDAY_OT' ||
    saturdayLog.payoutId !== null
  ) {
    return {
      eligible,
      disqualifyingDates,
      updatedSaturdayLogId: null,
    };
  }

  const nextBonusPay = eligible
    ? roundMoney(saturdayLog.saturdayBonusRateSnap)
    : 0;
  const nextTotalEarned = roundMoney(saturdayLog.basePay + nextBonusPay);

  if (
    saturdayLog.bonusPay !== nextBonusPay ||
    saturdayLog.totalEarned !== nextTotalEarned
  ) {
    await tx.attendanceLog.update({
      where: { id: saturdayLog.id },
      data: {
        bonusPay: nextBonusPay,
        totalEarned: nextTotalEarned,
      },
    });
    return {
      eligible,
      disqualifyingDates,
      updatedSaturdayLogId: saturdayLog.id,
    };
  }

  return {
    eligible,
    disqualifyingDates,
    updatedSaturdayLogId: null,
  };
}

export interface LogForSummary {
  date: string;
  status: string;
  basePay: number;
  bonusPay: number;
  totalEarned: number;
}

export function computeUnsettledSummary(
  logs: LogForSummary[]
): UnsettledSummaryDTO {
  let weekdayTotal = 0;
  let halfDayTotal = 0;
  let saturdayOtTotal = 0;
  let bonusTotal = 0;

  let workedDaysCount = 0;
  let halfDaysCount = 0;
  let saturdayOtCount = 0;
  let saturdayBonusCount = 0;
  let fullLeaveCount = 0;
  let holidayCount = 0;

  let startDate: string | null = null;
  let endDate: string | null = null;

  for (const log of logs) {
    if (!startDate || log.date < startDate) startDate = log.date;
    if (!endDate || log.date > endDate) endDate = log.date;

    switch (log.status) {
      case 'WORKED':
        workedDaysCount += 1;
        weekdayTotal += log.totalEarned;
        break;
      case 'HALF_DAY':
        halfDaysCount += 1;
        halfDayTotal += log.totalEarned;
        break;
      case 'SATURDAY_OT':
        saturdayOtCount += 1;
        saturdayOtTotal += log.basePay;
        if (log.bonusPay > 0) {
          saturdayBonusCount += 1;
          bonusTotal += log.bonusPay;
        }
        break;
      case 'FULL_LEAVE':
        fullLeaveCount += 1;
        break;
      case 'HOLIDAY':
        holidayCount += 1;
        break;
    }
  }

  weekdayTotal = roundMoney(weekdayTotal);
  halfDayTotal = roundMoney(halfDayTotal);
  saturdayOtTotal = roundMoney(saturdayOtTotal);
  bonusTotal = roundMoney(bonusTotal);

  const totalAmount = roundMoney(
    weekdayTotal + halfDayTotal + saturdayOtTotal + bonusTotal
  );

  return {
    totalAmount,
    weekdayTotal,
    halfDayTotal,
    saturdayOtTotal,
    bonusTotal,
    workedDaysCount,
    halfDaysCount,
    saturdayOtCount,
    saturdayBonusCount,
    fullLeaveCount,
    holidayCount,
    totalLogsCount: logs.length,
    startDate,
    endDate,
  };
}
