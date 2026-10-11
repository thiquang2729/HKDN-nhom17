import createClient, { type Client, type ClientOptions } from 'openapi-fetch';
import type { paths } from './generated/openapi';

export type {
  paths as ApiPaths,
  components as ApiComponents,
  operations as ApiOperations,
} from './generated/openapi';

export type ApiSchemas = import('./generated/openapi').components['schemas'];
export type ApiProblem = ApiSchemas['Problem'];
export type ApiClient = Client<paths>;
export type ApiClientOptions = Omit<ClientOptions, 'baseUrl'> & {
  /** API origin plus /api/v1. Use an origin-only override for /platform/v1 operations. */
  baseUrl: string;
};
export type ApiTransport = NonNullable<ApiClientOptions['fetch']>;

/**
 * Create one client per session/request scope with caller-supplied headers and transport.
 * X-Tenant-Id only requests a context; membership and permissions are verified by the server.
 * No token storage, tenant authorization or automatic write retries are performed here.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  return createClient<paths>(options);
}
