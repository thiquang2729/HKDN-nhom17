import { DynamicModule, Module, ModuleMetadata, Provider } from '@nestjs/common';
import { MeterProvider, PaymentProvider, BiometricProvider, NotificationProvider, ObjectStorage } from '@hkdn/contracts';
import { MockMeterProvider, MockPaymentProvider, MockBiometricProvider, MockNotificationProvider, MockObjectStorage } from './mock/mock-providers';

const adapters = [[MeterProvider, MockMeterProvider], [PaymentProvider, MockPaymentProvider], [BiometricProvider, MockBiometricProvider], [NotificationProvider, MockNotificationProvider], [ObjectStorage, MockObjectStorage]] as const;
@Module({
  providers: adapters.map(([provide, Adapter]) => ({ provide, useFactory: () => {
    const mode = process.env.INTEGRATIONS_MODE ?? (process.env.NODE_ENV === 'production' ? undefined : 'mock');
    if (mode !== 'mock') throw new Error('Explicit INTEGRATIONS_MODE=mock required; real adapters must be registered by application code');
    return new Adapter();
  } })),
  exports: adapters.map(([provide]) => provide),
})
export class IntegrationsModule {
  /** Vendor implementations stay adapter-owned; override all five tokens at the composition root. */
  static withAdapters(providers: readonly Provider[], imports: ModuleMetadata['imports'] = []): DynamicModule {
    for (const [token] of adapters) {
      if (!providers.some(provider => typeof provider === 'object' && 'provide' in provider && provider.provide === token)) throw new Error('Explicit custom adapter required for every provider interface');
    }
    return { module: IntegrationsModule, imports, providers: [...providers], exports: adapters.map(([token]) => token) };
  }
}
