import express from 'express';
import cookieParser from 'cookie-parser';
import { connectDb } from './db';
import { getEnv } from './env';
import { AppError } from './errors';
import { errorHandler } from './middleware/errorHandler';
import { asyncHandler } from './routes/asyncHandler';
import { authRouter } from './routes/auth';
import { booksRouter } from './routes/books';
import { checkoutRouter } from './routes/checkout';
import { ordersRouter } from './routes/orders';

export function createApp() {
  getEnv(); // fail fast on bad configuration

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  // CSRF hardening (DESIGN R12): state-changing requests must be JSON.
  app.use((req, _res, next) => {
    if (req.method === 'POST' && req.headers['content-length'] !== '0' && !req.is('application/json') && req.path !== '/api/auth/logout') {
      return next(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Requests must be sent as JSON.'));
    }
    next();
  });

  // Ensure a (cached) DB connection before any route runs.
  app.use(
    asyncHandler(async (_req, _res, next) => {
      await connectDb();
      next();
    }),
  );

  const api = express.Router();
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use(booksRouter);
  api.use('/auth', authRouter);
  api.use(checkoutRouter);
  api.use(ordersRouter);
  api.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Unknown API route.')));

  app.use('/api', api);
  app.use(errorHandler);
  return app;
}
