import { Router } from 'express';
import type { HealthResponseDto } from './health.dto.js';

export function healthRoutes(checkDatabase: () => Promise<void>) {
  const router = Router();
  router.get('/live', (_req, res) => {
    res.json({ status: 'ok' } satisfies HealthResponseDto);
  });
  router.get('/ready', async (_req, res) => {
    try {
      await checkDatabase();
      res.json({ status: 'ready' } satisfies HealthResponseDto);
    } catch {
      res.status(503).json({ status: 'unavailable' } satisfies HealthResponseDto);
    }
  });
  return router;
}
