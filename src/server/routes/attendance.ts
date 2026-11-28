import { Router } from 'express';
import {
  DATE_REGEX,
  logAttendanceSchema,
  MONTH_REGEX,
} from '../../shared/schemas.ts';
import { prisma } from '../db.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import {
  addDaysUTC,
  getMonthDateRange,
  isValidCalendarDate,
} from '../utils/date.ts';
import {
  computeUnsettledSummary,
  recalculateWeekSaturdayBonus,
  resolveStatusAndBasePay,
  roundMoney,
} from '../utils/payroll.ts';

export const attendanceRouter = Router();

attendanceRouter.use(requireAuth);

function serializeLog(log: {
  id: string;
  userId: string;
  date: string;
  status: string;
  weekdayRateSnap: number;
  halfDayRateSnap: number;
  saturdayOtRateSnap: number;
  saturdayBonusRateSnap: number;
  basePay: number;
  bonusPay: number;
  totalEarned: number;
  note: string | null;
  payoutId: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...log,
    createdAt: log.createdAt.toISOString(),
    updatedAt: log.updatedAt.toISOString(),
  };
}

attendanceRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const monthParam =
      typeof req.query.month === 'string' ? req.query.month : undefined;

    let rangeFilter: { gte: string; lte: string } | undefined;
    if (monthParam) {
      if (!MONTH_REGEX.test(monthParam)) {
        res
          .status(400)
          .json({ error: 'month query parameter must be in YYYY-MM format' });
        return;
      }
      const { startDate, endDate } = getMonthDateRange(monthParam);
      // Include +/- 6 days so week-boundary Monday-Saturday bonus rules display accurately
      rangeFilter = {
        gte: addDaysUTC(startDate, -6),
        lte: addDaysUTC(endDate, 6),
      };
    }

    const [logs, unsettledLogs] = await Promise.all([
      prisma.attendanceLog.findMany({
        where: {
          userId,
          ...(rangeFilter ? { date: rangeFilter } : {}),
        },
        orderBy: { date: 'asc' },
      }),
      prisma.attendanceLog.findMany({
        where: {
          userId,
          payoutId: null,
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    res.json({
      logs: logs.map(serializeLog),
      unsettledSummary: computeUnsettledSummary(unsettledLogs),
      unsettledLogs: unsettledLogs.map(serializeLog),
    });
  } catch (err) {
    next(err);
  }
});

attendanceRouter.get('/unsettled', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const unsettledLogs = await prisma.attendanceLog.findMany({
      where: { userId, payoutId: null },
      orderBy: { date: 'asc' },
    });

    res.json({
      logs: unsettledLogs.map(serializeLog),
      summary: computeUnsettledSummary(unsettledLogs),
    });
  } catch (err) {
    next(err);
  }
});

attendanceRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = logAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid attendance payload',
        issues: parsed.error.issues,
      });
      return;
    }

    const { date, action, note } = parsed.data;
    if (!isValidCalendarDate(date)) {
      res.status(400).json({ error: 'Invalid calendar date' });
      return;
    }

    const userId = req.user!.id;

    const existing = await prisma.attendanceLog.findUnique({
      where: { userId_date: { userId, date } },
    });

    if (existing && existing.payoutId !== null) {
      res.status(403).json({
        error:
          'This attendance entry is already settled in a payout and cannot be modified.',
      });
      return;
    }

    let settings = await prisma.salarySetting.findUnique({
      where: { userId },
    });

    if (!settings) {
      settings = await prisma.salarySetting.create({
        data: {
          userId,
          weekdayRate: 23000,
          halfDayRate: 11500,
          saturdayOtRate: 25000,
          saturdayBonusRate: 3000,
          currency: 'MMK',
        },
      });
    }

    const rateSnap = {
      weekdayRate: roundMoney(settings.weekdayRate),
      halfDayRate: roundMoney(settings.halfDayRate),
      saturdayOtRate: roundMoney(settings.saturdayOtRate),
      saturdayBonusRate: roundMoney(settings.saturdayBonusRate),
    };

    let status: string;
    let basePay: number;
    try {
      const resolved = resolveStatusAndBasePay(date, action, rateSnap);
      status = resolved.status;
      basePay = resolved.basePay;
    } catch (domainError) {
      res.status(400).json({
        error:
          domainError instanceof Error
            ? domainError.message
            : 'Invalid attendance action for this day',
      });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const saved = await tx.attendanceLog.upsert({
        where: { userId_date: { userId, date } },
        create: {
          userId,
          date,
          status,
          weekdayRateSnap: rateSnap.weekdayRate,
          halfDayRateSnap: rateSnap.halfDayRate,
          saturdayOtRateSnap: rateSnap.saturdayOtRate,
          saturdayBonusRateSnap: rateSnap.saturdayBonusRate,
          basePay,
          bonusPay: 0,
          totalEarned: basePay,
          note: note?.trim() || null,
        },
        update: {
          status,
          weekdayRateSnap: rateSnap.weekdayRate,
          halfDayRateSnap: rateSnap.halfDayRate,
          saturdayOtRateSnap: rateSnap.saturdayOtRate,
          saturdayBonusRateSnap: rateSnap.saturdayBonusRate,
          basePay,
          bonusPay: 0,
          totalEarned: basePay,
          note: note?.trim() || null,
        },
      });

      await recalculateWeekSaturdayBonus(tx, userId, date);

      const refreshed = await tx.attendanceLog.findUniqueOrThrow({
        where: { id: saved.id },
      });

      const unsettledLogs = await tx.attendanceLog.findMany({
        where: { userId, payoutId: null },
        orderBy: { date: 'asc' },
      });

      return {
        log: refreshed,
        unsettledSummary: computeUnsettledSummary(unsettledLogs),
      };
    });

    res.status(existing ? 200 : 201).json({
      log: serializeLog(result.log),
      unsettledSummary: result.unsettledSummary,
    });
  } catch (err) {
    next(err);
  }
});

attendanceRouter.delete('/:date', async (req: AuthenticatedRequest, res, next) => {
  try {
    const dateParam = req.params.date;
    const date = Array.isArray(dateParam) ? dateParam[0] : dateParam;

    if (!date || !DATE_REGEX.test(date) || !isValidCalendarDate(date)) {
      res.status(400).json({ error: 'Date must be a valid YYYY-MM-DD value' });
      return;
    }

    const userId = req.user!.id;
    const existing = await prisma.attendanceLog.findUnique({
      where: { userId_date: { userId, date } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Attendance entry not found' });
      return;
    }

    if (existing.payoutId !== null) {
      res.status(403).json({
        error:
          'This attendance entry is already settled in a payout and cannot be deleted.',
      });
      return;
    }

    const unsettledSummary = await prisma.$transaction(async (tx) => {
      await tx.attendanceLog.delete({
        where: { id: existing.id },
      });

      await recalculateWeekSaturdayBonus(tx, userId, date);

      const unsettledLogs = await tx.attendanceLog.findMany({
        where: { userId, payoutId: null },
        orderBy: { date: 'asc' },
      });

      return computeUnsettledSummary(unsettledLogs);
    });

    res.json({
      deletedDate: date,
      unsettledSummary,
    });
  } catch (err) {
    next(err);
  }
});
