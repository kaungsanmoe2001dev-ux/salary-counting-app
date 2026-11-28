import { Router } from 'express';
import { updateSettingsSchema } from '../../shared/schemas.ts';
import { prisma } from '../db.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import { roundMoney } from '../utils/payroll.ts';

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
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

    res.json({
      settings: {
        ...settings,
        updatedAt: settings.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid salary settings',
        issues: parsed.error.issues,
      });
      return;
    }

    const userId = req.user!.id;
    const {
      weekdayRate,
      halfDayRate,
      saturdayOtRate,
      saturdayBonusRate,
      currency,
    } = parsed.data;

    const updated = await prisma.salarySetting.upsert({
      where: { userId },
      create: {
        userId,
        weekdayRate: roundMoney(weekdayRate),
        halfDayRate: roundMoney(halfDayRate),
        saturdayOtRate: roundMoney(saturdayOtRate),
        saturdayBonusRate: roundMoney(saturdayBonusRate),
        currency: currency.toUpperCase(),
      },
      update: {
        weekdayRate: roundMoney(weekdayRate),
        halfDayRate: roundMoney(halfDayRate),
        saturdayOtRate: roundMoney(saturdayOtRate),
        saturdayBonusRate: roundMoney(saturdayBonusRate),
        currency: currency.toUpperCase(),
      },
    });

    res.json({
      settings: {
        ...updated,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
