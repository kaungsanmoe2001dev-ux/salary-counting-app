import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { loginSchema, registerSchema } from '../../shared/schemas.ts';
import { prisma } from '../db.ts';
import {
  type AuthenticatedRequest,
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.ts';

export const authRouter = Router();

authRouter.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid registration data',
        issues: parsed.error.issues,
      });
      return;
    }

    const { name, email, password } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
        },
      });

      const setting = await tx.salarySetting.create({
        data: {
          userId: user.id,
          weekdayRate: 23000,
          halfDayRate: 11500,
          saturdayOtRate: 25000,
          saturdayBonusRate: 3000,
          currency: 'MMK',
        },
      });

      return { user, setting };
    });

    const token = signAuthToken({
      userId: createdUser.user.id,
      email: createdUser.user.email,
    });
    setAuthCookie(req, res, token);

    res.status(201).json({
      token,
      user: {
        ...createdUser.user,
        createdAt: createdUser.user.createdAt.toISOString(),
      },
      settings: {
        ...createdUser.setting,
        updatedAt: createdUser.setting.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid credentials',
      });
      return;
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { salarySetting: true },
    });

    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    let settings = user.salarySetting;
    if (!settings) {
      settings = await prisma.salarySetting.create({
        data: {
          userId: user.id,
          weekdayRate: 23000,
          halfDayRate: 11500,
          saturdayOtRate: 25000,
          saturdayBonusRate: 3000,
          currency: 'MMK',
        },
      });
    }

    const token = signAuthToken({ userId: user.id, email: user.email });
    setAuthCookie(req, res, token);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt.toISOString(),
      },
      settings: {
        ...settings,
        updatedAt: settings.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (req, res) => {
  clearAuthCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    let settings = await prisma.salarySetting.findUnique({
      where: { userId: user.id },
    });

    if (!settings) {
      settings = await prisma.salarySetting.create({
        data: {
          userId: user.id,
          weekdayRate: 23000,
          halfDayRate: 11500,
          saturdayOtRate: 25000,
          saturdayBonusRate: 3000,
          currency: 'MMK',
        },
      });
    }

    res.json({
      user: {
        ...user,
        createdAt: user.createdAt.toISOString(),
      },
      settings: {
        ...settings,
        updatedAt: settings.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
