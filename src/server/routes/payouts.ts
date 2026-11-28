import { Router } from 'express';
import { createPayoutSchema } from '../../shared/schemas.ts';
import { prisma } from '../db.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { getTodayDateString, isValidCalendarDate } from '../utils/date.ts';
import { computeUnsettledSummary } from '../utils/payroll.ts';

export const payoutsRouter = Router();

payoutsRouter.use(requireAuth);

payoutsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const payouts = await prisma.payoutRecord.findMany({
      where: { userId },
      orderBy: [{ payoutDate: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      payouts: payouts.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

payoutsRouter.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const idParam = req.params.id;
    const id = Array.isArray(idParam) ? idParam[0] : idParam;

    const payout = await prisma.payoutRecord.findFirst({
      where: { id, userId },
      include: {
        attendanceLogs: {
          orderBy: { date: 'asc' },
        },
      },
    });

    if (!payout) {
      res.status(404).json({ error: 'Payout record not found' });
      return;
    }

    res.json({
      payout: {
        ...payout,
        createdAt: payout.createdAt.toISOString(),
        attendanceLogs: payout.attendanceLogs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
          updatedAt: l.updatedAt.toISOString(),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

payoutsRouter.post('/settle', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createPayoutSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid payout payload',
      });
      return;
    }

    const payoutDate = parsed.data.payoutDate ?? getTodayDateString();
    if (!isValidCalendarDate(payoutDate)) {
      res.status(400).json({ error: 'Invalid payout date' });
      return;
    }

    const userId = req.user!.id;
    const note = parsed.data.note?.trim() || null;

    const result = await prisma.$transaction(async (tx) => {
      const unsettledLogs = await tx.attendanceLog.findMany({
        where: { userId, payoutId: null },
        orderBy: { date: 'asc' },
      });

      if (unsettledLogs.length === 0) {
        return null;
      }

      const summary = computeUnsettledSummary(unsettledLogs);

      const payoutRecord = await tx.payoutRecord.create({
        data: {
          userId,
          payoutDate,
          startDate: summary.startDate!,
          endDate: summary.endDate!,
          totalAmount: summary.totalAmount,
          weekdayTotal: summary.weekdayTotal,
          halfDayTotal: summary.halfDayTotal,
          saturdayOtTotal: summary.saturdayOtTotal,
          bonusTotal: summary.bonusTotal,
          workedDaysCount: summary.workedDaysCount,
          halfDaysCount: summary.halfDaysCount,
          saturdayOtCount: summary.saturdayOtCount,
          saturdayBonusCount: summary.saturdayBonusCount,
          fullLeaveCount: summary.fullLeaveCount,
          holidayCount: summary.holidayCount,
          totalLogsCount: summary.totalLogsCount,
          note,
        },
      });

      await tx.attendanceLog.updateMany({
        where: {
          userId,
          payoutId: null,
          id: { in: unsettledLogs.map((l) => l.id) },
        },
        data: {
          payoutId: payoutRecord.id,
        },
      });

      const linkedLogs = await tx.attendanceLog.findMany({
        where: { payoutId: payoutRecord.id },
        orderBy: { date: 'asc' },
      });

      return { payoutRecord, linkedLogs };
    });

    if (!result) {
      res
        .status(400)
        .json({ error: 'There are no unsettled attendance entries to settle.' });
      return;
    }

    res.status(201).json({
      payout: {
        ...result.payoutRecord,
        createdAt: result.payoutRecord.createdAt.toISOString(),
        attendanceLogs: result.linkedLogs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
          updatedAt: l.updatedAt.toISOString(),
        })),
      },
      unsettledSummary: computeUnsettledSummary([]),
    });
  } catch (err) {
    next(err);
  }
});
