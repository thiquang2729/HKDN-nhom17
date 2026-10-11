import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID, randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import type { Duplex } from 'node:stream';
import { io, Socket } from 'socket.io-client';
import type { INestApplication } from '@nestjs/common';
import type { RealtimeEvent, VerifiedTenantContext } from '@hkdn/contracts';
import { IdentityAccess } from '../../src/modules/identity';
import { RealtimeModule, RealtimeGateway, RealtimeAudienceRegistry } from '../../src/modules/realtime';
import { ConnectionLeases } from '../../src/modules/realtime/connection-leases';

describe('realtime WebSocket upgrade and server audience (Redis required)', () => {
  let app: INestApplication; let origin: string; let userId: string;
  let gateway: RealtimeGateway; let audiences: RealtimeAudienceRegistry;
  const tenantId = randomUUID(); const resourceId = randomUUID(); const clients: Socket[] = [];
  const identity = {
    authenticateAccessToken: jest.fn(async (token: string) => {
      if (!token.startsWith('valid-')) throw new Error('Invalid token');
      return { userId: token.slice(6), tenantIds: [tenantId] };
    }),
    resolveTenantContext: jest.fn(async (request: { accessToken: string; requestedTenantId: string; correlationId: string }): Promise<VerifiedTenantContext> => {
      const principal = await identity.authenticateAccessToken(request.accessToken);
      if (request.requestedTenantId !== tenantId) throw new Error('Tenant denied');
      return { ...principal, tenantId, correlationId: request.correlationId, permissionCodes: ['billing.invoice.read'] };
    }),
  };
  beforeAll(async () => {
    @Global() @Module({ providers: [{ provide: IdentityAccess, useValue: identity }], exports: [IdentityAccess] }) class TestIdentityModule {}
    const module = await Test.createTestingModule({ imports: [TestIdentityModule, RealtimeModule] }).compile();
    app = module.createNestApplication(); await app.listen(0, '127.0.0.1');
    origin = `http://127.0.0.1:${app.getHttpServer().address().port}`;
    gateway = app.get(RealtimeGateway); audiences = app.get(RealtimeAudienceRegistry);
  });
  beforeEach(() => { userId = randomUUID(); });
  afterEach(() => { for (const client of clients.splice(0)) client.disconnect(); });
  afterAll(async () => { await app?.close(); });
  function connect(token = `valid-${userId}`): Promise<Socket> {
    const socket = io(origin, { path: '/api/v1/realtime', transports: ['websocket'], reconnection: false, forceNew: true, timeout: 2000, extraHeaders: { Authorization: `Bearer ${token}` } });
    clients.push(socket);
    return new Promise((resolve, reject) => { socket.once('connect', () => resolve(socket)); socket.once('connect_error', error => { socket.disconnect(); reject(error); }); });
  }
  const event = (): RealtimeEvent => ({ eventId: randomUUID(), type: 'invoice.updated', resourceId, tenantId, occurredAt: new Date().toISOString(), correlationId: 'http-42', version: 1, payload: { invoiceId: resourceId, status: 'paid', paidVnd: 100, outstandingVnd: 0 } });
  it('rejects missing/invalid token before Socket.IO connection', async () => {
    await expect(connect('')).rejects.toThrow(); await expect(connect('invalid')).rejects.toThrow();
  });
  it('caps connections at three per user', async () => {
    await connect(); await connect(); await connect(); await expect(connect()).rejects.toThrow();
  });
  it('reserves capacity before raw Engine.IO upgrade even without Socket.IO CONNECT', async () => {
    const rawSockets: Duplex[] = [];
    function rawUpgrade(): Promise<Duplex> {
      return new Promise((resolve, reject) => {
        const request = httpRequest(`${origin}/api/v1/realtime/?EIO=4&transport=websocket`, { headers: { Authorization: `Bearer valid-${userId}`, Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': randomBytes(16).toString('base64') } });
        request.once('upgrade', (_response, socket) => { rawSockets.push(socket); resolve(socket); });
        request.once('response', response => { response.resume(); reject(new Error(`Upgrade denied ${response.statusCode}`)); });
        request.once('error', reject); request.end();
      });
    }
    try {
      await rawUpgrade(); await rawUpgrade(); await rawUpgrade();
      await expect(rawUpgrade()).rejects.toThrow('Upgrade denied');
    } finally { for (const socket of rawSockets) socket.destroy(); }
  });
  it('enforces user connection leases across independent Redis clients and releases capacity', async () => {
    const one = new ConnectionLeases(), two = new ConnectionLeases();
    try {
      expect(await one.acquire(userId, 'one')).toBe(true);
      expect(await two.acquire(userId, 'two')).toBe(true);
      expect(await one.acquire(userId, 'three')).toBe(true);
      expect(await two.acquire(userId, 'four')).toBe(false);
      await one.release(userId, 'one'); expect(await two.acquire(userId, 'four')).toBe(true);
    } finally {
      for (const id of ['one', 'two', 'three', 'four']) await one.release(userId, id);
      await one.onModuleDestroy(); await two.onModuleDestroy();
    }
  });
  it('denies arbitrary client subscription and default owner-less delivery', async () => {
    const socket = await connect();
    const result = await new Promise(resolve => socket.emit('subscribe', { tenantId, roomId: randomUUID() }, resolve));
    expect(result).toEqual({ code: 'subscription-denied' });
    expect(await gateway.emitEvent(event())).toBe(0);
  });
  it('delivers only to owner-authorized resource, revalidates scope and monotonic version', async () => {
    let authorized = true;
    const stop = audiences.register({ subscriptions: async context => context.userId === userId ? [{ type: 'invoice.updated', resourceId }] : [], canReceive: async () => authorized });
    try {
      const socket = await connect(); await connect(`valid-${randomUUID()}`);
      const payload = event();
      const received = new Promise(resolve => socket.once('invoice.updated', resolve));
      expect(await gateway.emitEvent(payload)).toBe(1); expect(await received).toEqual(payload);
      expect(await gateway.emitEvent(payload)).toBe(0);
      authorized = false;
      expect(await gateway.emitEvent({ ...payload, version: 2 })).toBe(0);
      expect(await gateway.emitEvent({ ...payload, tenantId: randomUUID(), version: 2 })).toBe(0);
    } finally { stop(); }
  });
});
