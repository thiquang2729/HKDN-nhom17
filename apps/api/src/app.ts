import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { healthRoutes } from './modules/health/health.routes.js';
import { errorHandler, HttpError } from './shared/http/errors.js';
import { mountOpenApi } from './openapi.js';

interface AppOptions {
  webOrigin: string;
  checkDatabase: () => Promise<void>;
}

export function createApp({ webOrigin, checkDatabase }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader('X-Request-Id', res.locals.requestId as string);
    next();
  });
  app.use(helmet());
  app.use(cors({ origin: webOrigin, credentials: true, exposedHeaders: ['ETag', 'X-Request-Id'] }));
  app.use('/health', healthRoutes(checkDatabase));
  mountOpenApi(app);
  app.use('/api/v1', rateLimit({
    windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new HttpError(429, 'RATE_LIMITED', 'Too many requests')),
  }));
  app.use(express.json({ limit: '1mb' }));
  // Mount business module routers under /api/v1 after Identity/actor guards exist.
  app.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Resource not found')));
  app.use(errorHandler);
  return app;
}
