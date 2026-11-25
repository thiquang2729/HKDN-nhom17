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

  const mockDb = {
    tariffPlan: {
      findMany: async () => [
        {
          id: PLAN_LOCKED_ID,
          tenantId: TENANT_ID,
          utility: 'electricity',
          name: 'Biểu giá điện 2026',
          pricingMethod: 'fixed',
          validFrom: new Date('2026-01-01T00:00:00Z'),
          validTo: null,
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
      ],
      findFirst: async ({ where }: { where: { id: string } }) =>
        where.id === PLAN_LOCKED_ID
          ? {
              id: PLAN_LOCKED_ID,
              tenantId: TENANT_ID,
              utility: 'electricity',
              name: 'Biểu giá điện 2026',
              pricingMethod: 'fixed',
              validFrom: new Date('2026-01-01T00:00:00Z'),
              validTo: null,
              version: 1,
              usedOnIssuedInvoice: true,
              tiers: [],
            }
          : null,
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
              rates: [
                {
                  id: RATE_LOCKED_ID,
                  serviceId: SERVICE_ID,
                  validFrom: new Date('2026-01-01T00:00:00Z'),
                  validTo: null,
                  amountVnd: 100000,
                  usedOnIssuedInvoice: true,
                },
              ],
            }
          : null,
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

  return { app, auditLogs };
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

  it('rejects overlapping tariff effective dates (409) and invalid fixed tiers (422)', async () => {
    const { app } = createPricingTestHarness();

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

    const overlapping = await request(app)
      .post('/api/v1/me/pricing/tariffs')
      .set('X-Test-Role', 'landlord')
      .send({
        utility: 'electricity',
        name: 'Biểu giá trùng',
        pricingMethod: 'fixed',
        validFrom: '2026-06-01',
        tiers: [{ position: 1, fromQuantity: 0, toQuantity: null, unitPriceVnd: 4000 }],
      });
    expect(overlapping.status).toBe(409);
  });

  it('blocks deleting or modifying tariffs and service rates already used on issued invoices (409)', async () => {
    const { app } = createPricingTestHarness();

    const delPlan = await request(app)
      .delete(`/api/v1/me/pricing/tariffs/${PLAN_LOCKED_ID}`)
      .set('X-Test-Role', 'landlord');
    expect(delPlan.status).toBe(409);

    const patchRate = await request(app)
      .patch(`/api/v1/me/pricing/services/${SERVICE_ID}/rates/${RATE_LOCKED_ID}`)
      .set('X-Test-Role', 'landlord')
      .send({ amountVnd: 150000 });
    expect(patchRate.status).toBe(409);

    const delService = await request(app)
      .delete(`/api/v1/me/pricing/services/${SERVICE_ID}`)
      .set('X-Test-Role', 'landlord');
    expect(delService.status).toBe(409);
  });
});
