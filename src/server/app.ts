import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { verifySameOriginMutations } from './middleware/auth.ts';
import { attendanceRouter } from './routes/attendance.ts';
import { authRouter } from './routes/auth.ts';
import { payoutsRouter } from './routes/payouts.ts';
import { settingsRouter } from './routes/settings.ts';

export function createApiApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', verifySameOriginMutations);
  app.use('/api/auth', authRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/payouts', payoutsRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction
    ): void => {
      console.error('[API Error]', err);
      const status =
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        typeof (err as { status: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 500;
      const message =
        status < 500 && err instanceof Error
          ? err.message
          : 'An unexpected server error occurred';
      res.status(status).json({ error: message });
    }
  );

  return app;
}
