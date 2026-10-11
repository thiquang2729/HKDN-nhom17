import type { VerifiedTenantContext } from './tenant-context';

export type ProviderRequest = { context: VerifiedTenantContext; idempotencyKey: string };
export type Telemetry = { meterId: string; facilityId: string; sequence: number; observedAt: string; powerW: number; voltageV: number; consumptionKwh: string };
export type DeviceCommand = { deviceId: string; commandId: string; action: 'activate' | 'revoke' | 'snapshot'; credentialReference?: string };
export type CommandStatus = 'pending' | 'succeeded';
export type AccessEvent = { eventId: string; deviceId: string; credentialReference: string; occurredAt: string; result: 'allowed' | 'denied' };
export type PaymentTransaction = { externalId: string; amountVnd: number; reference: string; status: 'received' | 'pending' };
export type WebhookInput = { rawBody: Uint8Array; signature: string; timestamp: string };
export type Notification = { channel: 'push' | 'sms' | 'email'; recipientReference: string; template: string; parameters: Readonly<Record<string, string>> };
export type StoredObject = { key: string; contentType: string; size: number; sha256: string };

export abstract class MeterProvider {
  abstract readTelemetry(request: ProviderRequest, meterId: string): Promise<Telemetry | undefined>;
  abstract writeCommand(request: ProviderRequest, command: DeviceCommand): Promise<{ commandId: string; status: CommandStatus }>;
  abstract subscribeTelemetry(context: VerifiedTenantContext, facilityId: string, meterId: string, receive: (value: Telemetry) => void): Promise<() => void>;
}
export abstract class PaymentProvider {
  abstract createVietQr(request: ProviderRequest, input: { amountVnd: number; reference: string }): Promise<{ payload: string }>;
  abstract verifyWebhook(input: WebhookInput): Promise<boolean>;
  abstract queryTransaction(request: ProviderRequest, externalId: string): Promise<PaymentTransaction | undefined>;
}
export abstract class BiometricProvider {
  abstract sendCommand(request: ProviderRequest, command: DeviceCommand): Promise<{ commandId: string; status: CommandStatus }>;
  abstract queryCommand(request: ProviderRequest, commandId: string): Promise<CommandStatus | undefined>;
  abstract receiveAccessEvent(request: ProviderRequest, event: AccessEvent): Promise<void>;
}
export abstract class NotificationProvider {
  abstract send(request: ProviderRequest, notification: Notification): Promise<{ deliveryId: string }>;
}
export abstract class ObjectStorage {
  abstract upload(request: ProviderRequest, key: string, bytes: Uint8Array, contentType: string): Promise<StoredObject>;
  /** Caller must authorize purpose/resource ownership first; tenant prefix is defense in depth only. */
  abstract downloadUrl(request: ProviderRequest, key: string, expiresInSeconds: number): Promise<{ url: string; expiresAt: string }>;
  abstract delete(request: ProviderRequest, key: string): Promise<void>;
  abstract metadata(request: ProviderRequest, key: string): Promise<StoredObject | undefined>;
}
