import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient, type ApiClient, type ApiSchemas, type ApiTransport } from '@hkdn/contracts';

const invoiceId = '00000000-0000-4000-8000-000000000001';
const tenantId = '00000000-0000-4000-8000-000000000002';
const idempotencyKey = '00000000-0000-4000-8000-000000000003';
const payment: ApiSchemas['ManualPaymentInput'] = {
  channel: 'cash',
  amountVnd: 2500000,
  receivedAt: '2026-09-30T00:00:00Z',
  reason: 'Mock payment receipt',
  evidenceFileId: '00000000-0000-4000-8000-000000000004',
};

test('admin typed command serializes path, concurrency headers and integer VND body', async () => {
  const receipt = {
    data: { id: idempotencyKey, createdAt: payment.receivedAt },
  } satisfies ApiSchemas['EntityEnvelope'];
  const transport: ApiTransport = async (request) => {
    assert.equal(request.url, `https://api.hkdn.test/api/v1/invoices/${invoiceId}/manual-payments`);
    assert.equal(request.method, 'POST');
    assert.equal(request.headers.get('X-Tenant-Id'), tenantId);
    assert.equal(request.headers.get('If-Match'), '"invoice-v1"');
    assert.equal(request.headers.get('Idempotency-Key'), idempotencyKey);
    assert.equal(request.headers.get('Content-Type'), 'application/json');
    assert.deepEqual(await request.json(), payment);
    return Response.json(receipt, { status: 201 });
  };
  const client = createApiClient({
    baseUrl: 'https://api.hkdn.test/api/v1',
    headers: { 'X-Tenant-Id': tenantId },
    fetch: transport,
  });
  const { data, error, response } = await client.POST('/invoices/{id}/manual-payments', {
    params: {
      path: { id: invoiceId },
      header: { 'If-Match': '"invoice-v1"', 'Idempotency-Key': idempotencyKey },
    },
    body: payment,
  });
  assert.equal(response.status, 201);
  assert.equal(error, undefined);
  assert.equal(data?.data.id, idempotencyKey);
});

test('admin receives typed RFC 7807 error for stale invoice state', async () => {
  const problem = {
    type: 'https://api.hkdn.test/problems/precondition-failed',
    title: 'Precondition failed',
    status: 412,
    code: 'precondition-failed',
    requestId: idempotencyKey,
  } satisfies ApiSchemas['Problem'];
  const client = createApiClient({
    baseUrl: 'https://api.hkdn.test/api/v1',
    fetch: async () => Response.json(problem, {
      status: 412,
      headers: { 'Content-Type': 'application/problem+json' },
    }),
  });
  const { data, error, response } = await client.POST('/invoices/{id}/manual-payments', {
    params: {
      path: { id: invoiceId },
      header: { 'If-Match': '"stale"', 'Idempotency-Key': idempotencyKey },
    },
    body: payment,
  });
  assert.equal(data, undefined);
  assert.equal(error?.code, 'precondition-failed');
  assert.equal(response.headers.get('Content-Type'), 'application/problem+json');
});

// Compiled by Next.js; never executed. These errors must remain type errors.
export function checkAdminContractTypes(client: ApiClient) {
  // @ts-expect-error Financial commands require If-Match and Idempotency-Key.
  void client.POST('/invoices/{id}/manual-payments', { params: { path: { id: invoiceId } }, body: payment });
  // @ts-expect-error Only methods declared by OpenAPI are callable.
  void client.DELETE('/invoices/{id}', { params: { path: { id: invoiceId } } });
}
