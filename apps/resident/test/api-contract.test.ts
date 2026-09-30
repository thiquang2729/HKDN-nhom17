import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient, type ApiClient, type ApiSchemas, type ApiTransport } from '@hkdn/contracts';

const invoiceId = '00000000-0000-4000-8000-000000000001';

test('resident reads typed invoice amounts and immutable lines through a mocked transport', async () => {
  const invoice = {
    data: {
      id: invoiceId,
      createdAt: '2026-09-30T00:00:00Z',
      invoiceNumber: 'MOCK-202609-001',
      status: 'issued',
      currencyCode: 'VND',
      totalVnd: 2500000,
      paidVnd: 0,
      outstandingVnd: 2500000,
      lines: [{ lineType: 'rent', description: 'Mock rent', amountVnd: 2500000 }],
    },
  } satisfies ApiSchemas['InvoiceEnvelope'];
  const transport: ApiTransport = async (request) => {
    assert.equal(request.url, `https://api.hkdn.test/api/v1/invoices/${invoiceId}`);
    assert.equal(request.method, 'GET');
    return Response.json(invoice);
  };
  const client = createApiClient({ baseUrl: 'https://api.hkdn.test/api/v1', fetch: transport });
  const { data, error } = await client.GET('/invoices/{id}', { params: { path: { id: invoiceId } } });
  assert.equal(error, undefined);
  assert.equal(data?.data.outstandingVnd, 2500000);
  assert.equal(data?.data.lines[0].amountVnd, 2500000);
});

test('resident notices preserve opaque cursors and nullable nextCursor', async () => {
  const notices = {
    data: [],
    page: { nextCursor: null, hasMore: false },
  } satisfies ApiSchemas['CollectionEnvelope'];
  const client = createApiClient({
    baseUrl: 'https://api.hkdn.test/api/v1',
    fetch: async (request) => {
      const url = new URL(request.url);
      assert.equal(url.pathname, '/api/v1/resident/notices');
      assert.equal(url.searchParams.get('cursor'), 'opaque+/=');
      assert.equal(url.searchParams.get('limit'), '20');
      return Response.json(notices);
    },
  });
  const { data } = await client.GET('/resident/notices', {
    params: { query: { cursor: 'opaque+/=', limit: 20 } },
  });
  assert.deepEqual(data?.page, notices.page);
});

test('resident receives a typed problem for an invoice outside its scope', async () => {
  const problem = {
    type: 'https://api.hkdn.test/problems/resource-not-found',
    title: 'Resource not found',
    status: 404,
    code: 'resource-not-found',
    requestId: invoiceId,
  } satisfies ApiSchemas['Problem'];
  const client = createApiClient({
    baseUrl: 'https://api.hkdn.test/api/v1',
    fetch: async () => Response.json(problem, {
      status: 404,
      headers: { 'Content-Type': 'application/problem+json' },
    }),
  });
  const { data, error } = await client.GET('/invoices/{id}', { params: { path: { id: invoiceId } } });
  assert.equal(data, undefined);
  assert.equal(error?.requestId, invoiceId);
  assert.equal(error?.code, 'resource-not-found');
});

// Compiled by Next.js; never executed. These errors must remain type errors.
export function checkResidentContractTypes(client: ApiClient) {
  // @ts-expect-error Path parameters are required by OpenAPI.
  void client.GET('/invoices/{id}');
  // @ts-expect-error An endpoint absent from OpenAPI cannot be called.
  void client.GET('/resident/invoices');
  // @ts-expect-error Query enums are restricted to the published contract.
  void client.GET('/invoices', { params: { query: { status: 'unknown-status' } } });
}
