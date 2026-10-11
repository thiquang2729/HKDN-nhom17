import type { ConnectionOptions, JobsOptions } from 'bullmq';
export const QUEUES = { outbox: 'hkdn-outbox-poll', events: 'hkdn-domain-events', integrations: 'hkdn-integrations', schedules: 'hkdn-schedules', deadLetter: 'hkdn-dead-letter' } as const;
export const RETRY_POLICY: JobsOptions = { attempts: 5, backoff: { type: 'exponential', delay: 1000 }, removeOnComplete: false, removeOnFail: false };
export function redisConnection(url = process.env.REDIS_URL ?? 'redis://localhost:6379'): ConnectionOptions {
  const parsed = new URL(url);
  if (!['redis:', 'rediss:'].includes(parsed.protocol)) throw new Error('Invalid REDIS_URL protocol');
  return { host: parsed.hostname, port: Number(parsed.port || 6379), username: parsed.username ? decodeURIComponent(parsed.username) : undefined, password: parsed.password ? decodeURIComponent(parsed.password) : undefined, db: Number(parsed.pathname.slice(1) || 0), ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}), maxRetriesPerRequest: null };
}
