import { Inject, Injectable, Optional } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { IdentityAccess } from '../identity';
import { ConnectionLeases } from './connection-leases';
import type { Socket } from 'socket.io';
import { RealtimeAudienceRegistry } from './audience-registry';
import { correlationFromHttp } from '../integrations/transactional-outbox';
import { randomUUID } from 'node:crypto';

@Injectable()
export class RealtimeGuard {
  private readonly reservations = new WeakMap<IncomingMessage, { userId: string; leaseId: string; released: boolean }>();
  constructor(@Optional() @Inject(IdentityAccess) readonly identity: IdentityAccess | undefined, private readonly leases: ConnectionLeases, private readonly audiences: RealtimeAudienceRegistry) {}
  token(request: IncomingMessage): string {
    const authorization = request.headers.authorization;
    if (authorization?.startsWith('Bearer ')) return authorization.slice(7);
    const cookie = request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith('hkdn_access='));
    return cookie ? decodeURIComponent(cookie.slice('hkdn_access='.length)) : '';
  }
  async authenticate(request: IncomingMessage): Promise<{ userId: string; tenantIds: readonly string[] }> {
    if (!this.identity) throw new Error('Authentication unavailable');
    const origin = request.headers.origin;
    if (origin && origin !== (process.env.WEB_ORIGIN ?? 'http://localhost:3002')) throw new Error('Origin denied');
    return this.identity.authenticateAccessToken(this.token(request));
  }
  async reserveUpgrade(request: IncomingMessage): Promise<void> {
    const principal = await this.authenticate(request);
    if (!principal.tenantIds.length) throw new Error('No authorized tenant membership');
    const leaseId = randomUUID();
    if (!await this.leases.acquire(principal.userId, leaseId)) throw new Error('Connection limit exceeded');
    this.reservations.set(request, { userId: principal.userId, leaseId, released: false });
    request.socket.once('close', () => { void this.releaseUpgrade(request).catch(() => undefined); });
    if (request.socket.destroyed) { await this.releaseUpgrade(request); throw new Error('Upgrade connection closed'); }
  }
  private async releaseUpgrade(request: IncomingMessage): Promise<void> {
    const reservation = this.reservations.get(request);
    if (!reservation || reservation.released) return;
    reservation.released = true;
    await this.leases.release(reservation.userId, reservation.leaseId);
  }
  async prepare(socket: Socket): Promise<void> {
    const identity = await this.authenticate(socket.request);
    const reservation = this.reservations.get(socket.request);
    if (!reservation || reservation.released || reservation.userId !== identity.userId) throw new Error('Missing authorized upgrade lease');
    socket.data.userId = identity.userId;
    socket.data.leaseId = reservation.leaseId;
    socket.data.accessToken = this.token(socket.request);
    socket.data.correlationId = correlationFromHttp(socket.request.headers);
    socket.data.versions = new Map<string, number>();
    try {
      for (const tenantId of identity.tenantIds) {
        const context = await this.identity!.resolveTenantContext({ accessToken: socket.data.accessToken, requestedTenantId: tenantId, correlationId: socket.data.correlationId });
        for (const scope of await this.audiences.subscriptions(context)) {
          await socket.join(JSON.stringify([tenantId, scope.type, scope.resourceId]));
        }
      }
    } catch (error) { await this.releaseUpgrade(socket.request); throw error; }
  }
  async heartbeat(socket: Socket): Promise<void> {
    if (!this.identity || !await this.leases.renew(socket.data.userId, socket.data.leaseId)) throw new Error('Connection lease expired');
    await this.identity.authenticateAccessToken(socket.data.accessToken);
  }
  async release(socket: Socket): Promise<void> { await this.releaseUpgrade(socket.request); }
}
