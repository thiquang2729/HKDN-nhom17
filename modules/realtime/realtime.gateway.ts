import { WebSocketGateway, WebSocketServer, OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { REALTIME_EVENT_TYPES, RealtimeEvent } from '@hkdn/contracts';
import { Server, Socket } from 'socket.io';
import { RealtimeGuard } from './realtime.guard';
import { RealtimeAudienceRegistry } from './audience-registry';

const MINIMUM_FIELDS: Record<RealtimeEvent['type'], readonly string[]> = {
  'room.matrix.updated': ['roomId', 'facilityId', 'matrixStatus'],
  'energy.telemetry.updated': ['meterId', 'roomId', 'powerW', 'observedAt'],
  'energy.alert.opened': ['alertId', 'roomId', 'type', 'severity'],
  'invoice.updated': ['invoiceId', 'status', 'paidVnd', 'outstandingVnd'],
  'ticket.updated': ['ticketId', 'status', 'updatedAt'],
  'notice.published': ['noticeId', 'importance', 'publishedAt'],
  'access.event.recorded': ['eventId', 'result', 'occurredAt'],
  'security.alert.opened': ['alertId', 'type', 'occurredAt'],
};
@WebSocketGateway({ path: '/api/v1/realtime', transports: ['websocket'], serveClient: false })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() private server!: Server;
  private readonly heartbeats = new Map<string, NodeJS.Timeout>();
  constructor(private readonly guard: RealtimeGuard, private readonly audiences: RealtimeAudienceRegistry) {}
  afterInit(server: Server): void {
    // Engine.IO calls allowRequest before accepting the initial WebSocket upgrade.
    // Socket.IO auth payload is intentionally not accepted: it arrives after upgrade.
    server.engine.opts.allowRequest = (request, callback) => {
      void this.guard.reserveUpgrade(request).then(() => callback(null, true), () => callback('Unauthorized', false));
    };
    server.use((socket, next) => {
      void this.guard.prepare(socket).then(() => next(), () => {
        void this.guard.release(socket).catch(() => undefined).then(() => next(new Error('Realtime authorization denied')));
      });
    });
  }
  handleConnection(socket: Socket): void {
    socket.on('subscribe', (_payload, acknowledge) => { if (typeof acknowledge === 'function') acknowledge({ code: 'subscription-denied' }); });
    socket.on('join', (_payload, acknowledge) => { if (typeof acknowledge === 'function') acknowledge({ code: 'subscription-denied' }); });
    const timer = setInterval(() => { void this.guard.heartbeat(socket).catch(() => socket.disconnect(true)); }, 20000);
    timer.unref(); this.heartbeats.set(socket.id, timer);
  }
  async handleDisconnect(socket: Socket): Promise<void> {
    const timer = this.heartbeats.get(socket.id); if (timer) clearInterval(timer);
    this.heartbeats.delete(socket.id);
    await this.guard.release(socket).catch(() => undefined); // Crash/disconnect fallback is bounded lease expiry.
  }
  async emitEvent(event: RealtimeEvent): Promise<number> {
    if (!REALTIME_EVENT_TYPES.includes(event.type) || !Number.isSafeInteger(event.version) || event.version < 1 || !event.eventId || !event.resourceId || !event.correlationId || !Number.isFinite(Date.parse(event.occurredAt)) || MINIMUM_FIELDS[event.type].some(field => !(field in event.payload))) throw new Error('Invalid realtime event envelope');
    let delivered = 0;
    for (const socket of this.server.sockets.sockets.values()) {
      try {
        const context = await this.guard.identity!.resolveTenantContext({ accessToken: socket.data.accessToken, requestedTenantId: event.tenantId, correlationId: event.correlationId });
        if (!await this.audiences.canReceive(context, event)) continue;
        const key = JSON.stringify([event.tenantId, event.type, event.resourceId]);
        const versions = socket.data.versions as Map<string, number>;
        if ((versions.get(key) ?? 0) >= event.version) continue;
        versions.set(key, event.version); socket.emit(event.type, event); delivered++;
      } catch { /* Best effort, fail closed on authorization or resolver/dependency failure. REST recovers. */ }
    }
    return delivered;
  }
}
