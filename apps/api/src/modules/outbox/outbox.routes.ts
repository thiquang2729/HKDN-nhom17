import { Router } from 'express';
import { fail, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { processPendingOutboxJobs, type OutboxMailSender } from './outbox.worker.js';

export function createOutboxRouter(
  portal: PortalContextHelpers,
  sendMail?: OutboxMailSender,
  identitySecret?: string,
): Router {
  const router = Router();
  const { db, context } = portal;

  router.post('/me/jobs/process', async (req, res) => {
    const ctx = await context(req, 'jobs.read');
    const summary = await processPendingOutboxJobs(db, {
      tenantId: ctx.tenantId,
      batchSize: 50,
      ...(sendMail ? { sendMail } : {}),
      ...(identitySecret ? { identitySecret } : {}),
    });
    res.json({ data: summary });
  });

  router.post('/me/jobs/:id/retry', async (req, res) => {
    const ctx = await context(req, 'jobs.read');
    const id = uuid.parse(req.params.id);

    const existing = await db.outboxJob.findFirst({
      where: { id, tenantId: ctx.tenantId },
    });
    if (!existing) {
      return fail(404, 'Không tìm thấy tác vụ nền.');
    }
    if (existing.status === 'completed') {
      return fail(409, 'Tác vụ nền này đã hoàn thành.');
    }

    await db.outboxJob.update({
      where: { id },
      data: {
        status: 'queued',
        attempts: 0,
        lastError: null,
      },
    });

    const summary = await processPendingOutboxJobs(db, {
      tenantId: ctx.tenantId,
      batchSize: 10,
      ...(sendMail ? { sendMail } : {}),
      ...(identitySecret ? { identitySecret } : {}),
    });
    const refreshed = await db.outboxJob.findUnique({ where: { id } });

    res.json({
      data: {
        job: refreshed
          ? {
              id: refreshed.id,
              jobType: refreshed.jobType,
              status: refreshed.status,
              attempts: refreshed.attempts,
              lastError: refreshed.lastError,
              updatedAt: refreshed.updatedAt.toISOString(),
            }
          : null,
        summary,
      },
    });
  });

  return router;
}
