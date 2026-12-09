import {
  AdminTenantResolutionError,
  fetchWithSessionRefresh,
  resolveAdminTenantId,
} from './tenant-context';

const API = '/api/v1';

export class SettingsApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'SettingsApiError';
  }
}

export interface ApiPropertySettings {
  id: string;
  name: string;
  address: string;
  timezone: string;
  billingCloseDay: number;
  dueDays: number;
  updatedAt: string;
}

export interface ApiFloorItem {
  id: string;
  name: string;
  sortOrder: number;
  roomCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ApiUtilityKind = 'electricity' | 'water';
export type ApiPricingMethod = 'fixed' | 'tiered';
export type ApiServiceBillingBasis = 'per_room' | 'per_resident' | 'per_vehicle';

export interface ApiTariffTier {
  id: string;
  tariffPlanId: string;
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  unitPriceVnd: number;
}

export interface ApiTariffPlan {
  id: string;
  etag?: string | undefined;
  utility: ApiUtilityKind;
  name: string;
  pricingMethod: ApiPricingMethod;
  validFrom: string;
  validTo: string | null;
  version: number;
  usedOnIssuedInvoice: boolean;
  tiers: ApiTariffTier[];
}

export interface ApiServiceRate {
  id: string;
  etag?: string | undefined;
  version?: number | undefined;
  serviceId: string;
  validFrom: string;
  validTo: string | null;
  amountVnd: number;
  usedOnIssuedInvoice: boolean;
}

export interface ApiServiceItem {
  id: string;
  etag?: string | undefined;
  version?: number | undefined;
  code: string;
  name: string;
  billingBasis: ApiServiceBillingBasis;
  active: boolean;
  rates: ApiServiceRate[];
}

export interface TariffTierPayload {
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  unitPriceVnd: number;
}

async function getTenantId(): Promise<string> {
  try {
    return await resolveAdminTenantId();
  } catch (err) {
    if (err instanceof AdminTenantResolutionError) {
      throw new SettingsApiError(err.status, err.message);
    }
    throw new SettingsApiError(
      401,
      err instanceof Error ? err.message : 'Chưa chọn tổ chức quản lý.',
    );
  }
}

async function requestSettings<T>(path: string, init: RequestInit = {}): Promise<T> {
  const tenantId = await getTenantId();
  const headers = new Headers(init.headers);
  headers.set('X-Tenant-Id', tenantId);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetchWithSessionRefresh(`${API}${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers,
  });

  const payload =
    response.status === 204
      ? null
      : ((await response.json().catch(() => null)) as {
          detail?: string;
          message?: string;
        } | null);

  if (!response.ok) {
    const detail =
      payload?.detail || payload?.message || `Yêu cầu thất bại (HTTP ${response.status}).`;
    throw new SettingsApiError(response.status, detail);
  }

  return payload as T;
}

// ============================================================================
// Property Settings & Floors (A01 / FR.09.2.1)
// ============================================================================

export async function fetchPropertySettingsApi(): Promise<{
  settings: ApiPropertySettings;
  canManage: boolean;
}> {
  const res = await requestSettings<{
    data: ApiPropertySettings;
    canManage?: boolean;
  }>('/me/property-settings');
  return {
    settings: res.data,
    canManage: res.canManage === true,
  };
}

export async function updatePropertySettingsApi(payload: {
  name: string;
  address: string;
  timezone: string;
  billingCloseDay: number;
  dueDays: number;
}): Promise<ApiPropertySettings> {
  const res = await requestSettings<{ data: ApiPropertySettings }>(
    '/me/property-settings',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function fetchFloorsApi(): Promise<{
  floors: ApiFloorItem[];
  canManage: boolean;
}> {
  const res = await requestSettings<{
    data: ApiFloorItem[];
    canManage?: boolean;
  }>('/me/floors');
  return {
    floors: res.data ?? [],
    canManage: res.canManage === true,
  };
}

export async function createFloorApi(payload: {
  name: string;
  sortOrder: number;
  roomCount?: number;
}): Promise<ApiFloorItem> {
  const res = await requestSettings<{ data: ApiFloorItem }>('/me/floors', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateFloorApi(
  floorId: string,
  payload: { name?: string; sortOrder?: number; roomCount?: number },
): Promise<ApiFloorItem> {
  const res = await requestSettings<{ data: ApiFloorItem }>(
    `/me/floors/${floorId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function deleteFloorApi(floorId: string): Promise<{ id: string }> {
  const res = await requestSettings<{ data: { id: string } }>(
    `/me/floors/${floorId}`,
    {
      method: 'DELETE',
    },
  );
  return res.data;
}

// ============================================================================
// Tariff Plans & Services (B05 / FR.09.3.1)
// ============================================================================

export async function fetchTariffPlansApi(): Promise<{
  plans: ApiTariffPlan[];
  canManage: boolean;
}> {
  const res = await requestSettings<{
    data: ApiTariffPlan[];
    canManage?: boolean;
  }>('/me/pricing/tariffs');
  return {
    plans: res.data ?? [],
    canManage: res.canManage === true,
  };
}

export async function createTariffPlanApi(payload: {
  utility: ApiUtilityKind;
  name: string;
  pricingMethod: ApiPricingMethod;
  validFrom: string;
  validTo?: string | null;
  tiers: TariffTierPayload[];
}): Promise<ApiTariffPlan> {
  const res = await requestSettings<{ data: ApiTariffPlan }>('/me/pricing/tariffs', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      validTo: payload.validTo ?? null,
    }),
  });
  return res.data;
}

export async function updateTariffPlanApi(
  planId: string,
  payload: {
    name?: string;
    pricingMethod?: ApiPricingMethod;
    validFrom?: string;
    validTo?: string | null;
    tiers?: TariffTierPayload[];
  },
  etag?: string,
): Promise<ApiTariffPlan> {
  const res = await requestSettings<{ data: ApiTariffPlan }>(
    `/me/pricing/tariffs/${planId}`,
    {
      method: 'PATCH',
      ...(etag ? { headers: { 'If-Match': etag } } : {}),
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function deleteTariffPlanApi(
  planId: string,
  etag?: string,
): Promise<{ id: string }> {
  const res = await requestSettings<{ data: { id: string } }>(
    `/me/pricing/tariffs/${planId}`,
    {
      method: 'DELETE',
      ...(etag ? { headers: { 'If-Match': etag } } : {}),
    },
  );
  return res.data;
}

export async function fetchServicesApi(): Promise<{
  services: ApiServiceItem[];
  canManage: boolean;
}> {
  const res = await requestSettings<{
    data: ApiServiceItem[];
    canManage?: boolean;
  }>('/me/pricing/services');
  return {
    services: res.data ?? [],
    canManage: res.canManage === true,
  };
}

export async function createServiceApi(payload: {
  code: string;
  name: string;
  billingBasis: ApiServiceBillingBasis;
  initialRateVnd: number;
  validFrom: string;
}): Promise<ApiServiceItem> {
  const res = await requestSettings<{ data: ApiServiceItem }>('/me/pricing/services', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateServiceApi(
  serviceId: string,
  payload: {
    name?: string;
    billingBasis?: ApiServiceBillingBasis;
    active?: boolean;
  },
  etag?: string,
): Promise<ApiServiceItem> {
  const res = await requestSettings<{ data: ApiServiceItem }>(
    `/me/pricing/services/${serviceId}`,
    {
      method: 'PATCH',
      ...(etag ? { headers: { 'If-Match': etag } } : {}),
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function deleteServiceApi(
  serviceId: string,
  etag?: string,
): Promise<{ id: string }> {
  const res = await requestSettings<{ data: { id: string } }>(
    `/me/pricing/services/${serviceId}`,
    {
      method: 'DELETE',
      ...(etag ? { headers: { 'If-Match': etag } } : {}),
    },
  );
  return res.data;
}

export async function createServiceRateApi(
  serviceId: string,
  payload: {
    validFrom: string;
    validTo?: string | null;
    amountVnd: number;
  },
): Promise<ApiServiceRate> {
  const res = await requestSettings<{ data: ApiServiceRate }>(
    `/me/pricing/services/${serviceId}/rates`,
    {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        validTo: payload.validTo ?? null,
      }),
    },
  );
  return res.data;
}

export async function updateServiceRateApi(
  serviceId: string,
  rateId: string,
  payload: {
    validFrom?: string;
    validTo?: string | null;
    amountVnd?: number;
  },
  etag?: string,
): Promise<ApiServiceRate> {
  const res = await requestSettings<{ data: ApiServiceRate }>(
    `/me/pricing/services/${serviceId}/rates/${rateId}`,
    {
      method: 'PATCH',
      ...(etag ? { headers: { 'If-Match': etag } } : {}),
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function deleteServiceRateApi(
  serviceId: string,
  rateId: string,
  etag?: string,
): Promise<{ id: string }> {
  const res = await requestSettings<{ data: { id: string } }>(
    `/me/pricing/services/${serviceId}/rates/${rateId}`,
    {
      method: 'DELETE',
      ...(etag ? { headers: { 'If-Match': etag } } : {}),
    },
  );
  return res.data;
}
