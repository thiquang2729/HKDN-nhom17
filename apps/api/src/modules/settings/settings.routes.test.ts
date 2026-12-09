import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { createSettingsRouter } from './settings.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const FLOOR_1_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const FLOOR_2_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function createSettingsTestHarness() {
  const auditLogs: Array<{ action: string; targetId: string | null }> = [];
  let orgState = {
    id: TENANT_ID,
    name: 'Nhà trọ An Bình',
    address: '123 Minh Khai, Hà Nội',
    timezone: 'Asia/Ho_Chi_Minh',
    billingCloseDay: 25,
    dueDays: 5,
    updatedAt: new Date('2026-11-25T00:00:00Z'),
  };
  let floorsState = [
    {
      id: FLOOR_1_ID,
      tenantId: TENANT_ID,
      name: 'Tầng 1',
      sortOrder: 1,
      createdAt: new Date('2026-11-01T00:00:00Z'),
      updatedAt: new Date('2026-11-01T00:00:00Z'),
    },
    {
      id: FLOOR_2_ID,
      tenantId: TENANT_ID,
      name: 'Tầng 2',
      sortOrder: 2,
      createdAt: new Date('2026-11-01T00:00:00Z'),
      updatedAt: new Date('2026-11-01T00:00:00Z'),
    },
  ];
  const roomsState: Array<{floor:number; operationalStatus:string; code?:string}> = [
    { floor: 1, operationalStatus: 'available' },
    { floor: 1, operationalStatus: 'maintenance' },
  ];

  const mockDb = {
    organization: {
      findUnique: async () => orgState,
      update: async ({ data }: { data: Partial<typeof orgState> }) => {
        orgState = { ...orgState, ...data, updatedAt: new Date('2026-11-25T10:00:00Z') };
        return orgState;
      },
    },
    floor: {
      findMany: async () => [...floorsState].sort((a, b) => a.sortOrder - b.sortOrder),
      createMany: async ({
        data,
      }: {
        data: Array<{ tenantId: string; name: string; sortOrder: number }>;
      }) => {
        for (const item of data) {
          if (!floorsState.some((f) => f.sortOrder === item.sortOrder)) {
            floorsState.push({
              id: `00000000-0000-4000-8000-00000000000${item.sortOrder}`,
              tenantId: item.tenantId,
              name: item.name,
              sortOrder: item.sortOrder,
              createdAt: new Date('2026-11-25T00:00:00Z'),
              updatedAt: new Date('2026-11-25T00:00:00Z'),
            });
          }
        }
        return { count: data.length };
      },
      findFirst: async ({
        where,
      }: {
        where: {
          id?: string | { not: string };
          OR?: Array<{ sortOrder?: number; name?: string }>;
        };
      }) => {
        return (
          floorsState.find((f) => {
            if (typeof where.id === 'string' && f.id !== where.id) return false;
            if (typeof where.id === 'object' && where.id.not === f.id) return false;
            if (where.OR) {
              return where.OR.some(
                (cond) =>
                  (cond.sortOrder !== undefined && f.sortOrder === cond.sortOrder) ||
                  (cond.name !== undefined && f.name === cond.name),
              );
            }
            return true;
          }) ?? null
        );
      },
      create: async ({ data }: { data: { tenantId: string; name: string; sortOrder: number } }) => {
        const created = {
          id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          ...data,
          createdAt: new Date('2026-11-25T00:00:00Z'),
          updatedAt: new Date('2026-11-25T00:00:00Z'),
        };
        floorsState.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { name: string; sortOrder: number };
      }) => {
        floorsState = floorsState.map((f) =>
          f.id === where.id ? { ...f, ...data, updatedAt: new Date('2026-11-25T10:00:00Z') } : f,
        );
        return floorsState.find((f) => f.id === where.id)!;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        floorsState = floorsState.filter((f) => f.id !== where.id);
        return { id: where.id };
      },
    },
    room: {
      findMany: async (args?: {where?:{floor?:number;operationalStatus?:string};take?:number}) => {
        if (args?.where?.operationalStatus === "unconfigured") return roomsState.filter(r => r.floor === args.where?.floor && r.operationalStatus === "unconfigured").map(r => ({...r,id:r.code})).sort((a,b)=>(b.code??"").localeCompare(a.code??"")).slice(0,args.take);
        return roomsState;
      },
      deleteMany: async ({where}: {where:{id:{in:string[]}}}) => {
        const before = roomsState.length;
        for (let i = roomsState.length - 1; i >= 0; i--) if (roomsState[i]?.code && where.id.in.includes(roomsState[i]!.code!)) roomsState.splice(i,1);
        return {count:before-roomsState.length};
      },
      findFirst: async ({where}: {where:{code:{in:string[]}}}) => roomsState.find(r => r.code && where.code.in.includes(r.code)) ?? null,
      createMany: async ({data}: {data:Array<{floor:number; operationalStatus:string; code:string}>}) => { roomsState.push(...data); return {count:data.length}; },
      count: async ({ where }: { where: { floor: number } }) =>
        roomsState.filter((r) => r.floor === where.floor && r.operationalStatus !== 'inactive')
          .length,
    },
  };

  const portal: PortalContextHelpers = {
    db: mockDb as unknown as PortalContextHelpers['db'],
    actor: async () => {
      throw new Error('not used');
    },
    context: async (req, permission) => {
      const role = req.get('X-Test-Role') || 'landlord';
      if (permission && !permissions(role).includes(permission)) {
        return fail(403, 'Bạn không có quyền thực hiện thao tác này.');
      }
      return {
        tenantId: TENANT_ID,
        user: { id: 'actor-1', displayName: 'Tester', role } as unknown as Awaited<
          ReturnType<PortalContextHelpers['context']>
        >['user'],
        member: { role } as unknown as Awaited<
          ReturnType<PortalContextHelpers['context']>
        >['member'],
      };
    },
    mutate: async (req, permission, fn) => {
      const ctx = await portal.context(req, permission);
      return fn(mockDb as unknown as Parameters<typeof fn>[0], ctx);
    },
    audit: async (_tx, _ctx, action, targetId) => {
      auditLogs.push({ action, targetId });
    },
  };

  const app = express();
  app.use(express.json());
  app.use('/api/v1', createSettingsRouter(portal));
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      res.status(422).json({ detail: err.issues[0]?.message ?? 'Invalid input' });
      return;
    }
    if (err instanceof Problem) {
      res.status(err.status).json({ detail: err.message });
      return;
    }
    res.status(500).json({ detail: 'Internal error' });
  };
  app.use(errorHandler);

  return { app, auditLogs, roomsState };
}

describe('settings.routes', () => {
  it('resizes a floor while preserving configured rooms and locked floor identity', async () => {
    const { app, roomsState } = createSettingsTestHarness();
    const route = '/api/v1/me/floors/' + FLOOR_1_ID;
    const increased = await request(app).patch(route).send({roomCount:5});
    expect(increased.status).toBe(200); expect(increased.body.data.roomCount).toBe(5);
    expect(roomsState.filter(r=>r.operationalStatus==='unconfigured').map(r=>r.code)).toEqual(['P.100','P.101','P.102']);
    const decreased = await request(app).patch(route).send({roomCount:3});
    expect(decreased.status).toBe(200); expect(roomsState.filter(r=>r.floor===1)).toHaveLength(3);
    expect(roomsState.filter(r=>r.operationalStatus==='unconfigured').map(r=>r.code)).toEqual(['P.100']);
    const locked = await request(app).patch(route).send({roomCount:3,name:'Changed'});
    expect(locked.status).toBe(422);
    const blocked = await request(app).patch(route).send({roomCount:1});
    expect(blocked.status).toBe(409); expect(roomsState.filter(r=>r.floor===1)).toHaveLength(3);
  });
  it('creates ten unconfigured rooms with automatic floor-based codes', async () => {
    const { app, roomsState } = createSettingsTestHarness();
    const res = await request(app).post('/api/v1/me/floors').send({name:'Tầng 3',sortOrder:3,roomCount:10});
    expect(res.status).toBe(201);
    expect(res.body.data.roomCount).toBe(10);
    const newlyCreated = roomsState.filter(r => r.floor === 3);
    expect(newlyCreated.map(r => r.code)).toEqual(Array.from({length:10},(_,i)=>'P.'+(300+i)));
    expect(newlyCreated.every(r => r.operationalStatus === 'unconfigured')).toBe(true);
    const duplicate = await request(app).post('/api/v1/me/floors').send({name:'Tầng 3 khác',sortOrder:3,roomCount:10});
    expect(duplicate.status).toBe(409);
    expect(roomsState.filter(r => r.floor === 3)).toHaveLength(10);
    const invalid = await request(app).post('/api/v1/me/floors').send({name:'Tầng 4',sortOrder:4,roomCount:101});
    expect(invalid.status).toBe(422);
  });
  it('rejects a generated room code already used in the property', async () => {
    const { app, roomsState } = createSettingsTestHarness();
    roomsState.push({floor:1,operationalStatus:'inactive',code:'P.300'});
    const response = await request(app).post('/api/v1/me/floors').send({name:'Tầng 3',sortOrder:3,roomCount:10});
    expect(response.status).toBe(409);
    expect(roomsState.filter(r => r.floor === 3)).toHaveLength(0);
  });
  it('blocks manager and resident from mutating property settings and floors (403)', async () => {
    const { app } = createSettingsTestHarness();

    for (const role of ['manager', 'resident']) {
      const patchProp = await request(app)
        .patch('/api/v1/me/property-settings')
        .set('X-Test-Role', role)
        .send({
          name: 'Cơ sở mới',
          address: '456 Giải Phóng',
          timezone: 'Asia/Ho_Chi_Minh',
          billingCloseDay: 20,
          dueDays: 5,
        });
      expect(patchProp.status).toBe(403);

      const postFloor = await request(app)
        .post('/api/v1/me/floors')
        .set('X-Test-Role', role)
        .send({ name: 'Tầng 3', sortOrder: 3 });
      expect(postFloor.status).toBe(403);

      const delFloor = await request(app)
        .delete(`/api/v1/me/floors/${FLOOR_2_ID}`)
        .set('X-Test-Role', role);
      expect(delFloor.status).toBe(403);
    }

    const residentGet = await request(app)
      .get('/api/v1/me/property-settings')
      .set('X-Test-Role', 'resident');
    expect(residentGet.status).toBe(403);
  });

  it('allows admin to update property settings and records audit event', async () => {
    const { app, auditLogs } = createSettingsTestHarness();

    const res = await request(app)
      .patch('/api/v1/me/property-settings')
      .set('X-Test-Role', 'landlord')
      .send({
        name: 'Tòa nhà HKDN Trung Tâm',
        address: '88 Cầu Giấy, Hà Nội',
        timezone: 'Asia/Ho_Chi_Minh',
        billingCloseDay: 28,
        dueDays: 7,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.billingCloseDay).toBe(28);
    expect(res.body.data.dueDays).toBe(7);
    expect(auditLogs).toContainEqual({
      action: 'settings.property.updated',
      targetId: TENANT_ID,
    });
  });

  it('blocks deleting a floor with active rooms (409) and allows deleting empty floor', async () => {
    const { app, auditLogs } = createSettingsTestHarness();

    const blocked = await request(app)
      .delete(`/api/v1/me/floors/${FLOOR_1_ID}`)
      .set('X-Test-Role', 'landlord');
    expect(blocked.status).toBe(409);

    const allowed = await request(app)
      .delete(`/api/v1/me/floors/${FLOOR_2_ID}`)
      .set('X-Test-Role', 'landlord');
    expect(allowed.status).toBe(200);
    expect(auditLogs).toContainEqual({
      action: 'settings.floor.deleted',
      targetId: FLOOR_2_ID,
    });
  });
});
