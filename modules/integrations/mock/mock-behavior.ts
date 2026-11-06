import { createHash } from 'node:crypto';
import type { ProviderRequest } from '@hkdn/contracts';

export class ProviderTransientError extends Error {}
export class ProviderIdempotencyConflict extends Error {}
export type MockLog = { operation: string; tenantId: string; correlationId: string; outcome: 'attempt' | 'replay' };
export class MockBehavior {
  readonly logs: MockLog[] = [];
  private readonly failures = new Map<string, number>();
  private readonly results = new Map<string, { fingerprint: string; result: Promise<unknown> }>();
  constructor(private readonly log: (entry: MockLog) => void = entry => console.log(JSON.stringify(entry))) {}
  failNext(operation: string, count = 1): void { this.failures.set(operation, count); }
  async execute<T>(operation: string, request: ProviderRequest, input: unknown, action: () => Promise<T> | T, idempotent = true): Promise<T> {
    if (!request.context.tenantId || !request.context.correlationId || !request.idempotencyKey) throw new Error('Provider context and idempotency key required');
    const key = `${request.context.tenantId}:${operation}:${request.idempotencyKey}`;
    const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const existing = idempotent ? this.results.get(key) : undefined;
    const entry: MockLog = { operation, tenantId: request.context.tenantId, correlationId: request.context.correlationId, outcome: existing ? 'replay' : 'attempt' };
    this.logs.push(entry); this.log(entry);
    if (existing) {
      if (existing.fingerprint !== fingerprint) throw new ProviderIdempotencyConflict('Idempotency key reused with different request');
      return structuredClone(await existing.result) as T;
    }
    const failures = this.failures.get(operation) ?? 0;
    if (failures > 0) { this.failures.set(operation, failures - 1); throw new ProviderTransientError('Transient mock provider failure'); }
    const result = Promise.resolve().then(action);
    if (idempotent) this.results.set(key, { fingerprint, result });
    try { return structuredClone(await result); }
    catch (error) { this.results.delete(key); throw error; }
  }
}
