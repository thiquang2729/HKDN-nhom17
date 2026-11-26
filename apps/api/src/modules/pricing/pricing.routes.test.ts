import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { Problem, fail, permissions, type PortalContextHelpers } from '../../portal/context.js';
import { createPricingRouter } from './pricing.routes.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const PLAN_LOCKED_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SERVICE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RATE_LOCKED_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function createPricingTestHarness() {
  const auditLogs: Array<{ action: string; targetId: string | null }> = [];
  let closedPlanValidTo: Date | null = null;
  let closedRateValidTo: Date | null = null;

  const mockDb = {
    tariffPlan: {
      findMany: async ({ where }: { where?: { id?: { not?: string } } } = {}) => {
        if (where?.id?.not === PLAN_LOCKED_ID) return [];
        return [
          {
            id: PLAN_LOCKED_ID,
            tenantId: TENANT_ID,
            utility: 'electricity',
            name: 'Biểu giá điện 2026',
            pricingMethod: 'fixed',
            validFrom: new Date('2026-01-01T00:00:00Z'),
            validTo: closedPlanValidTo,
            version: 1,
            usedOnIssuedInvoice: true,
            tiers: [
              {
                id: 't1',
                tariffPlanId: PLAN_LOCKED_ID,
                position: 1,
                fromQuantity: 0,
                toQuantity: null,
                unitPriceVnd: 3800,
              },
            ],
          },
        ];
      },
      findFirst: async ({ where }: { where: { id: string } }) =>
        where.id === PLAN_LOCKED_ID
          ? {
              id: PLAN_LOCKED_ID,
              tenantId: TENANT_ID,
              utility: 'electricity',
              name: 'Biểu giá điện 2026',
              pricingMethod: 'fixed',
              validFrom: new Date('2026-01-01T00:00:00Z'),
              validTo: closedPlanValidTo,
              version: 1,
              usedOnIssuedInvoice: true,
              tiers: [
                {
                  id: 't1',
                  tariffPlanId: PLAN_LOCKED_ID,
                  position: 1,
                  fromQuantity: 0,
                  toQuantity: null,
                  unitPriceVnd: 3800,
                },
              ],
            }
          : null,
      updateMany: async ({ data }: { data: { validTo: Date | null } }) => {
        closedPlanValidTo = data.validTo;
        return { count: 1 };
      },
      create: async ({
        data,
      }: {
        data: {
          utility: string;
          name: string;
          pricingMethod: string;
          validFrom: Date;
          validTo: Date | null;
          tiers: {
            create: Array<{
              position: number;
              fromQuantity: unknown;
              toQuantity: unknown;
              unitPriceVnd: unknown;
            }>;
          };
        };
      }) => ({
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        tenantId: TENANT_ID,
        utility: data.utility,
        name: data.name,
        pricingMethod: data.pricingMethod,
        validFrom: data.validFrom,
        validTo: data.validTo,
        version: 1,
        usedOnIssuedInvoice: false,
        tiers: data.tiers.create.map((t, idx) => ({
          id: `nt-${idx}`,
          tariffPlanId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          position: t.position,
          fromQuantity: Number(t.fromQuantity),
          toQuantity: t.toQuantity === null ? null : Number(t.toQuantity),
          unitPriceVnd: Number(t.unitPriceVnd),
        })),
      }),
    },
    serviceItem: {
      findMany: async () => [],
      findFirst: async ({ where }: { where: { id?: string } }) =>
        where.id === SERVICE_ID
          ? {
              id: SERVICE_ID,
              tenantId: TENANT_ID,
              code: 'WIFI',
              name: 'Internet',
              billingBasis: 'per_room',
              active: true,
              version: 2,
              rates: [
                {
                  id: RATE_LOCKED_ID,
                  serviceId: SERVICE_ID,
                  validFrom: new Date('2026-01-01T00:00:00Z'),
                  validTo: closedRateValidTo,
                  amountVnd: 100000,
                  version: 1,
                  usedOnIssuedInvoice: true,
                },
              ],
            }
          : null,
      update: async ({ data }: { data: { name?: string; active?: boolean } }) => ({
        id: SERVICE_ID,
        tenantId: TENANT_ID,
        code: 'WIFI',
        name: data.name ?? 'Internet',
        billingBasis: 'per_room',
        active: data.active ?? true,
        version: 3,
        rates: [
          {
            id: RATE_LOCKED_ID,
            serviceId: SERVICE_ID,
            validFrom: new Date('2026-01-01T00:00:00Z'),
            validTo: closedRateValidTo,
            amountVnd: 100000,
            version: 1,
            usedOnIssuedInvoice: true,
          },
        ],
      }),
    },
    serviceRate: {
      updateMany: async ({ data }: { data: { validTo: Date | null } }) => {
        closedRateValidTo = data.validTo;
        return { count: 1 };
      },
      update: async ({ data }: { data: { validTo?: Date | null } }) => {
        if (data.validTo !== undefined) closedRateValidTo = data.validTo;
        return {
          id: RATE_LOCKED_ID,
          serviceId: SERVICE_ID,
          validFrom: new Date('2026-01-01T00:00:00Z'),
          validTo: closedRateValidTo,
          amountVnd: 100000,
          usedOnIssuedInvoice: true,
        };
      },
      create: async ({
        data,
      }: {
        data: { serviceId: string; validFrom: Date; validTo: Date | null; amountVnd: unknown };
      }) => ({
        id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        serviceId: data.serviceId,
        validFrom: data.validFrom,
        validTo: data.validTo,
        amountVnd: Number(data.amountVnd),
        usedOnIssuedInvoice: false,
      }),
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
        user: { id: 'actor-1', displayName: 'Tester' } as unknown as Awaited<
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
  app.use('/api/v1', createPricingRouter(portal));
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

  return {
    app,
    auditLogs,
    getClosedPlanValidTo: () => closedPlanValidTo,
    getClosedRateValidTo: () => closedRateValidTo,
  };
}

describe('pricing.routes', () => {
  it('blocks manager and resident from mutating tariffs and services (403)', async () => {
    const { app } = createPricingTestHarness();

    for (const role of ['manager', 'resident']) {
      const res = await request(app)
        .post('/api/v1/me/pricing/tariffs')
        .set('X-Test-Role', role)
        .send({
          utility: 'water',
          name: 'Biểu giá nước',
          pricingMethod: 'fixed',
          validFrom: '2026-01-01',
          tiers: [{ position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 20000 }],
        });
      expect(res.status).toBe(403);
    }
  });

  it('rejects invalid fixed tiers (422) and overlapping start dates <= current plan (409), while auto-closing open plan on newer validFrom (C1)', async () => {
    const { app, getClosedPlanValidTo, getClosedRateValidTo } = createPricingTestHarness();

    const invalidFixed = await request(app)
      .post('/api/v1/me/pricing/tariffs')
      .set('X-Test-Role', 'landlord')
      .send({
        utility: 'electricity',
        name: 'Biểu giá sai',
        pricingMethod: 'fixed',
        validFrom: '2027-01-01',
        tiers: [
          { position: 1, fromQuantity: 0, toQuantity: 50, unitPriceVnd: 3500 },
          { position: 2, fromQuantity: 50, toQuantity: null, unitPriceVnd: 4000 },
        ],
      });
    expect(invalidFixed.status).toBe(422);

    // Same start date as open plan -> 409
    const sameStart = await request(app)
      .post('/api/v1/me/pricing/tariffs')
      .set('X-Test-Role', 'landlord')
      .send({
        utility: 'electricity',
        name: 'Biểu giá trùng ngày bắt đầu',
        pricingMethod: 'fixed',
        validFrom: '2026-01-01',
        tiers: [{ position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 4000 }],
      });
    expect(sameStart.status).toBe(409);

    // Newer start date -> 201 and auto-closes previous open plan to 2026-05-31
    const nextVersion = await request(app)
      .post('/api/v1/me/pricing/tariffs')
      .set('X-Test-Role', 'landlord')
      .send({
        utility: 'electricity',
        name: 'Biểu giá điện T6/2026',
        pricingMethod: 'fixed',
        validFrom: '2026-06-01',
        tiers: [{ position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 4000 }],
      });
    expect(nextVersion.status).toBe(201);
    expect(getClosedPlanValidTo()?.toISOString().slice(0, 10)).toBe('2026-05-31');

    // Same for service rate: auto-closes open locked rate to 2026-06-30 when adding 2026-07-01
    const nextRate = await request(app)
      .post(`/api/v1/me/pricing/services/${SERVICE_ID}/rates`)
      .set('X-Test-Role', 'landlord')
      .send({
        validFrom: '2026-07-01',
        amountVnd: 120000,
      });
    expect(nextRate.status).toBe(201);
    expect(getClosedRateValidTo()?.toISOString().slice(0, 10)).toBe('2026-06-30');
  });

  it('blocks deleting or editing amounts on used tariffs/rates (409), while allowing closing validTo (C1)', async () => {
    const { app } = createPricingTestHarness();

    const delPlan = await request(app)
      .delete(`/api/v1/me/pricing/tariffs/${PLAN_LOCKED_ID}`)
      .set('X-Test-Role', 'landlord');
    expect(delPlan.status).toBe(409);

    const patchRateAmount = await request(app)
      .patch(`/api/v1/me/pricing/services/${SERVICE_ID}/rates/${RATE_LOCKED_ID}`)
      .set('X-Test-Role', 'landlord')
      .send({ amountVnd: 150000 });
    expect(patchRateAmount.status).toBe(409);

    const closeRateOnly = await request(app)
      .patch(`/api/v1/me/pricing/services/${SERVICE_ID}/rates/${RATE_LOCKED_ID}`)
      .set('X-Test-Role', 'landlord')
      .send({ validTo: '2026-12-31' });
    expect(closeRateOnly.status).toBe(200);
    expect(closeRateOnly.body.data.validTo).toBe('2026-12-31');

    const delService = await request(app)
      .delete(`/api/v1/me/pricing/services/${SERVICE_ID}`)
      .set('X-Test-Role', 'landlord');
    expect(delService.status).toBe(409);
  });

  it('enforces ETag/If-Match optimistic locking (412) and blocks changing billingBasis on invoiced services (M3, M4)', async () => {
    const { app } = createPricingTestHarness();

    // Changing billingBasis when service has usedOnIssuedInvoice rate -> 409
    const changeBasis = await request(app)
      .patch(`/api/v1/me/pricing/services/${SERVICE_ID}`)
      .set('X-Test-Role', 'landlord')
      .set('If-Match', `W/"svc-${SERVICE_ID}-v2"`)
      .send({ billingBasis: 'per_resident' });
    expect(changeBasis.status).toBe(409);

    // Stale If-Match on service -> 412
    const staleService = await request(app)
      .patch(`/api/v1/me/pricing/services/${SERVICE_ID}`)
      .set('X-Test-Role', 'landlord')
      .set('If-Match', `W/"svc-${SERVICE_ID}-v1"`)
      .send({ name: 'Internet cáp quang' });
    expect(staleService.status).toBe(412);

    // Matching If-Match updates name and returns bumped ETag
    const okService = await request(app)
      .patch(`/api/v1/me/pricing/services/${SERVICE_ID}`)
      .set('X-Test-Role', 'landlord')
      .set('If-Match', `W/"svc-${SERVICE_ID}-v2"`)
      .send({ name: 'Internet cáp quang' });
    expect(okService.status).toBe(200);
    expect(okService.headers.etag).toBe(`W/"svc-${SERVICE_ID}-v3"`);

    // Single-tier tiered plan rejected -> 422
    const badTiered = await request(app)
      .post('/api/v1/me/pricing/tariffs')
      .set('X-Test-Role', 'landlord')
      .send({
        utility: 'water',
        name: 'Nước lũy tiến lỗi 1 bậc',
        pricingMethod: 'tiered',
        validFrom: '2026-06-01',
        tiers: [{ position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 20000 }],
      });
    expect(badTiered.status).toBe(422);
  });
});
