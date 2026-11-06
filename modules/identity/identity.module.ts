import { DynamicModule, Global, Module } from '@nestjs/common';
import type { AuthService } from '../../auth.service';
import { IdentityAccess } from './identity-access';
import { IdentityAccessService } from './identity-access.service';

@Global()
@Module({})
export class IdentityModule {
  /** Register once at the application composition root with its existing AuthService. */
  static register(auth: AuthService): DynamicModule {
    return {
      module: IdentityModule,
      providers: [
        { provide: 'AUTH', useValue: auth },
        { provide: IdentityAccess, useClass: IdentityAccessService },
      ],
      exports: [IdentityAccess, 'AUTH'],
    };
  }
}
