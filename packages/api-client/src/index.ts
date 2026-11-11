import createClient from 'openapi-fetch';
import type { paths } from '@hkdn/contracts';

// Caller supplies /api/v2 base URL; cookies remain same-origin by default.
export function createApiClient(baseUrl = '/api/v2') {
  return createClient<paths>({ baseUrl, credentials: 'same-origin' });
}
