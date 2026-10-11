import { randomUUID } from 'node:crypto';
import { MockBehavior, MockMeterProvider, MockPaymentProvider, MockBiometricProvider, MockNotificationProvider, MockObjectStorage, IntegrationsModule, MeterProvider, PaymentProvider, BiometricProvider, NotificationProvider, ObjectStorage } from '../../src/modules/integrations';
import { Test } from '@nestjs/testing';

const context = { userId: randomUUID(), tenantId: randomUUID(), permissionCodes: [], correlationId: 'http-42' };
const request = { context, idempotencyKey: randomUUID() };
describe('mock provider contracts', () => {
  let behavior: MockBehavior;
  beforeEach(() => { behavior = new MockBehavior(() => undefined); });
  it('retries transient failure with correlation and deduplicates notification requests', async () => {
    const provider = new MockNotificationProvider(behavior);
    const notification = { channel: 'email' as const, recipientReference: 'user-reference', template: 'invoice-issued', parameters: {} };
    behavior.failNext('notification.send');
    await expect(provider.send(request, notification)).rejects.toThrow('Transient');
    const result = await provider.send(request, notification);
    expect(await provider.send(request, notification)).toEqual(result);
    expect(behavior.logs.every(log => log.correlationId === context.correlationId)).toBe(true);
    expect(JSON.stringify(behavior.logs)).not.toContain('user-reference');
    await expect(provider.send(request, { ...notification, template: 'other' })).rejects.toThrow('Idempotency');
  });
  it('verifies signed webhook timestamp, invalid signatures and duplicate/partial/excess fixtures', async () => {
    const provider = new MockPaymentProvider(behavior);
    for (const amountVnd of [50, 100, 150]) {
      const fixture = provider.signedFixture({ externalId: randomUUID(), reference: 'invoice-ref', amountVnd, status: 'received' });
      expect(await provider.verifyWebhook(fixture)).toBe(true);
      expect(await provider.verifyWebhook({ ...fixture, signature: 'bad' })).toBe(false);
      expect(await provider.verifyWebhook({ ...fixture, timestamp: '1' })).toBe(false);
    }
    const fixture = provider.signedFixture({ externalId: 'duplicate', reference: 'ref', amountVnd: 100, status: 'received' });
    expect(await provider.verifyWebhook(fixture)).toBe(true);
    expect(await provider.verifyWebhook(fixture)).toBe(true);
    expect((await provider.createVietQr(request, { amountVnd: 100, reference: 'ref' })).payload).toContain('100');
  });
  it('does not treat an offline biometric command as succeeded', async () => {
    const provider = new MockBiometricProvider(behavior);
    const command = { commandId: randomUUID(), deviceId: 'device', action: 'revoke' as const };
    provider.setOffline(context, 'device', true);
    await expect(provider.sendCommand(request, command)).rejects.toThrow('offline');
    expect(await provider.queryCommand(request, command.commandId)).toBeUndefined();
    provider.setOffline(context, 'device', false);
    expect((await provider.sendCommand(request, command)).status).toBe('succeeded');
    expect(await provider.sendCommand(request, command)).toEqual({ commandId: command.commandId, status: 'succeeded' });
  });
  it('keeps meter subscriptions and readings tenant scoped', async () => {
    const provider = new MockMeterProvider(behavior);
    const receive = jest.fn();
    const stop = await provider.subscribeTelemetry(context, 'facility', 'meter', receive);
    const telemetry = { meterId: 'meter', facilityId: 'facility', sequence: 1, observedAt: new Date().toISOString(), powerW: 10, voltageV: 220, consumptionKwh: '1.000' };
    provider.publishTelemetry({ ...context, tenantId: randomUUID() }, telemetry);
    expect(receive).not.toHaveBeenCalled();
    provider.publishTelemetry(context, telemetry);
    expect(receive).toHaveBeenCalledWith(telemetry);
    expect(await provider.readTelemetry(request, 'meter')).toEqual(telemetry);
    stop(); provider.publishTelemetry(context, { ...telemetry, sequence: 2 });
    expect(receive).toHaveBeenCalledTimes(1);
  });
  it('stores only mock bytes in memory, validates tenant keys and bounded download URLs', async () => {
    const provider = new MockObjectStorage(behavior);
    const key = `${context.tenantId}/ticket/file`;
    const metadata = await provider.upload(request, key, Buffer.from('mock bytes'), 'text/plain');
    expect(metadata.size).toBe(10);
    expect(metadata.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(await provider.metadata(request, key)).toEqual(metadata);
    expect((await provider.downloadUrl(request, key, 60)).url).toMatch(/^https:\/\/mock-storage\.invalid\//);
    await expect(provider.downloadUrl(request, key, 3600)).rejects.toThrow('expiry');
    await expect(provider.metadata(request, `${randomUUID()}/file`)).rejects.toThrow('tenant');
    await provider.delete({ ...request, idempotencyKey: randomUUID() }, key);
    expect(await provider.metadata(request, key)).toBeUndefined();
  });
  it('allows explicit application adapter registration without executing mock factories', async () => {
    const previous = process.env.INTEGRATIONS_MODE; process.env.INTEGRATIONS_MODE = 'custom';
    try {
      const tokens = [MeterProvider, PaymentProvider, BiometricProvider, NotificationProvider, ObjectStorage];
      const adapters = tokens.map(provide => ({ provide, useValue: { adapter: 'configured' } }));
      const module = await Test.createTestingModule({ imports: [IntegrationsModule.withAdapters(adapters)] }).compile();
      for (const token of tokens) expect(module.get(token)).toEqual({ adapter: 'configured' });
      await module.close();
    } finally { if (previous === undefined) delete process.env.INTEGRATIONS_MODE; else process.env.INTEGRATIONS_MODE = previous; }
  });
});
