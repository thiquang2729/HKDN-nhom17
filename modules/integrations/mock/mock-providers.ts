import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { MeterProvider, PaymentProvider, BiometricProvider, NotificationProvider, ObjectStorage } from '@hkdn/contracts';
import type { ProviderRequest, VerifiedTenantContext, Telemetry, DeviceCommand, CommandStatus, AccessEvent, PaymentTransaction, WebhookInput, Notification, StoredObject } from '@hkdn/contracts';
import { MockBehavior, ProviderTransientError } from './mock-behavior';

export class MockMeterProvider extends MeterProvider {
  private readonly readings = new Map<string, Telemetry>();
  private readonly subscriptions = new Map<string, Set<(value: Telemetry) => void>>();
  constructor(readonly behavior = new MockBehavior()) { super(); }
  readTelemetry(request: ProviderRequest, meterId: string) {
    return this.behavior.execute('meter.read', request, meterId, () => this.readings.get(`${request.context.tenantId}/${meterId}`), false);
  }
  writeCommand(request: ProviderRequest, command: DeviceCommand) {
    return this.behavior.execute('meter.command', request, command, () => ({ commandId: command.commandId, status: 'succeeded' as const }));
  }
  async subscribeTelemetry(context: VerifiedTenantContext, facilityId: string, meterId: string, receive: (value: Telemetry) => void) {
    const topic = `${context.tenantId}/${facilityId}/${meterId}`;
    const callbacks = this.subscriptions.get(topic) ?? new Set();
    callbacks.add(receive); this.subscriptions.set(topic, callbacks);
    return () => { callbacks.delete(receive); if (!callbacks.size) this.subscriptions.delete(topic); };
  }
  publishTelemetry(context: VerifiedTenantContext, value: Telemetry): void {
    const key = `${context.tenantId}/${value.meterId}`;
    const previous = this.readings.get(key);
    if (previous && value.sequence <= previous.sequence) return;
    this.readings.set(key, structuredClone(value));
    this.subscriptions.get(`${context.tenantId}/${value.facilityId}/${value.meterId}`)?.forEach(receive => receive(structuredClone(value)));
  }
}

export class MockPaymentProvider extends PaymentProvider {
  private readonly secret: Buffer;
  private readonly transactions = new Map<string, PaymentTransaction>();
  constructor(readonly behavior = new MockBehavior(), secret?: string) { super(); this.secret = secret ? Buffer.from(secret) : randomBytes(32); }
  createVietQr(request: ProviderRequest, input: { amountVnd: number; reference: string }) {
    if (!Number.isSafeInteger(input.amountVnd) || input.amountVnd <= 0) return Promise.reject(new Error('Invalid integer VND amount'));
    return this.behavior.execute('payment.qr', request, input, () => ({ payload: `MOCK-VIETQR:${input.amountVnd}:${input.reference}` }));
  }
  async verifyWebhook(input: WebhookInput): Promise<boolean> {
    if (!/^\d{10}$/.test(input.timestamp) || Math.abs(Date.now() / 1000 - Number(input.timestamp)) > 300 || !/^[a-f0-9]{64}$/i.test(input.signature)) return false;
    const expected = createHmac('sha256', this.secret).update(input.timestamp + '.').update(input.rawBody).digest();
    return timingSafeEqual(expected, Buffer.from(input.signature, 'hex'));
  }
  signedFixture(transaction: PaymentTransaction, timestamp = String(Math.floor(Date.now() / 1000))): WebhookInput {
    const rawBody = Buffer.from(JSON.stringify(transaction));
    return { rawBody, timestamp, signature: createHmac('sha256', this.secret).update(timestamp + '.').update(rawBody).digest('hex') };
  }
  recordTransaction(context: VerifiedTenantContext, transaction: PaymentTransaction): void { this.transactions.set(`${context.tenantId}/${transaction.externalId}`, structuredClone(transaction)); }
  queryTransaction(request: ProviderRequest, externalId: string) {
    return this.behavior.execute('payment.query', request, externalId, () => this.transactions.get(`${request.context.tenantId}/${externalId}`), false);
  }
}

export class MockBiometricProvider extends BiometricProvider {
  private readonly offline = new Set<string>();
  private readonly commands = new Map<string, CommandStatus>();
  readonly accessEvents: AccessEvent[] = [];
  constructor(readonly behavior = new MockBehavior()) { super(); }
  setOffline(context: VerifiedTenantContext, deviceId: string, offline: boolean): void {
    const key = `${context.tenantId}/${deviceId}`;
    if (offline) this.offline.add(key); else this.offline.delete(key);
  }
  sendCommand(request: ProviderRequest, command: DeviceCommand) {
    return this.behavior.execute('biometric.command', request, command, () => {
      if (this.offline.has(`${request.context.tenantId}/${command.deviceId}`)) throw new ProviderTransientError('Device offline; command not acknowledged');
      this.commands.set(`${request.context.tenantId}/${command.commandId}`, 'succeeded');
      return { commandId: command.commandId, status: 'succeeded' as const };
    });
  }
  queryCommand(request: ProviderRequest, commandId: string) {
    return this.behavior.execute('biometric.query', request, commandId, () => this.commands.get(`${request.context.tenantId}/${commandId}`), false);
  }
  receiveAccessEvent(request: ProviderRequest, event: AccessEvent) {
    return this.behavior.execute('biometric.access', request, event, () => { this.accessEvents.push(structuredClone(event)); });
  }
}

export class MockNotificationProvider extends NotificationProvider {
  constructor(readonly behavior = new MockBehavior()) { super(); }
  send(request: ProviderRequest, notification: Notification) {
    return this.behavior.execute('notification.send', request, notification, () => ({ deliveryId: randomUUID() }));
  }
}

export class MockObjectStorage extends ObjectStorage {
  private readonly objects = new Map<string, { bytes: Uint8Array; metadata: StoredObject }>();
  constructor(readonly behavior = new MockBehavior()) { super(); }
  private assertKey(request: ProviderRequest, key: string): void {
    if (!key.startsWith(`${request.context.tenantId}/`) || key.includes('..') || key.includes('\\')) throw new Error('Object key is outside tenant');
  }
  async upload(request: ProviderRequest, key: string, bytes: Uint8Array, contentType: string) {
    this.assertKey(request, key);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    return this.behavior.execute('storage.upload', request, { key, sha256, contentType }, () => {
      const metadata = { key, contentType, size: bytes.byteLength, sha256 };
      this.objects.set(key, { bytes: Uint8Array.from(bytes), metadata }); return metadata;
    });
  }
  async downloadUrl(request: ProviderRequest, key: string, expiresInSeconds: number) {
    this.assertKey(request, key);
    if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 1 || expiresInSeconds > 300) throw new Error('Invalid download expiry');
    if (!this.objects.has(key)) throw new Error('Object not found');
    return this.behavior.execute('storage.download', request, { key, expiresInSeconds }, () => {
      const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
      return { url: `https://mock-storage.invalid/${encodeURIComponent(key)}?expires=${encodeURIComponent(expiresAt)}&signature=${randomBytes(16).toString('hex')}`, expiresAt };
    }, false);
  }
  async delete(request: ProviderRequest, key: string) {
    this.assertKey(request, key);
    return this.behavior.execute('storage.delete', request, key, () => { this.objects.delete(key); });
  }
  async metadata(request: ProviderRequest, key: string) {
    this.assertKey(request, key);
    return this.behavior.execute('storage.metadata', request, key, () => this.objects.get(key)?.metadata, false);
  }
}
