import { fetchWithSessionRefresh, resolveAdminTenantId } from './tenant-context';

const API = '/api/v1';

export interface ApiBillingPeriod {
  id: string;
  code: string;
  label: string;
  startsOn: string;
  endsOn: string;
  dueOn: string;
  status: string;
}

export interface ApiRoomOption {
  id: string;
  code: string;
  floor: number;
  operationalStatus: string;
}

export interface ApiContractOption {
  id: string;
  contractCode: string;
  roomId: string;
  roomCode: string;
  residentId: string;
  residentName: string;
  startsOn: string;
  endsOn: string;
  status: string;
}

export interface ApiMeterReadingOptions {
  schedule?: {
    billingCloseDay: number;
    dueDays: number;
  };
  rooms: ApiRoomOption[];
  billingPeriods: ApiBillingPeriod[];
  contracts: ApiContractOption[];
}

export interface ApiMeterReadingItem {
  id: string;
  etag?: string | undefined;
  roomId: string;
  roomCode: string;
  utility: 'electricity' | 'water';
  purpose: 'period_close' | 'move_out';
  billingPeriodId: string | null;
  periodCode: string | null;
  periodLabel: string;
  contractId: string | null;
  contractCode: string | null;
  residentName: string | null;
  previousReadingId: string | null;
  previousValue: number;
  currentValue: number;
  consumption: number;
  unit: string;
  readAt: string;
  evidenceCode: string;
  evidenceFileId?: string | null | undefined;
  evidenceFileName: string | null;
  evidencePreviewUrl: string | null;
  hasEvidenceImage?: boolean | undefined;
  lockedForBilling: boolean;
  actorId: string;
  actorName: string;
  auditNote: string | null;
  createdAt: string;
}

export interface ApiLatestReadingSuggestion {
  previousReadingId: string | null;
  previousValue: number;
  readAt: string | null;
  lockedForBilling: boolean;
}

export interface ApiUtilitySeriesPoint {
  monthKey: string;
  monthLabel: string;
  electricityKwh: number;
  waterCubicMeters: number;
}

export interface ApiMeterReadingSummary {
  series?: ApiUtilitySeriesPoint[];
  latestMonth?: ApiUtilitySeriesPoint | null;
  counts: {
    total: number;
    locked: number;
    unlocked: number;
  };
}

export interface CreateBillingPeriodPayload {
  code: string;
  label: string;
  startsOn: string;
  endsOn: string;
  dueOn: string;
}

export interface CreateMeterReadingPayload {
  roomId: string;
  billingPeriodId?: string | undefined;
  contractId?: string | undefined;
  previousReadingId?: string | undefined;
  utility: 'electricity' | 'water';
  purpose: 'period_close' | 'move_out';
  previousValue?: number | undefined;
  currentValue: number;
  readAt?: string | undefined;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidenceFileId: string;
  auditNote?: string | undefined;
}

export interface UpdateMeterReadingPayload {
  previousValue?: number | undefined;
  currentValue: number;
  readAt?: string | undefined;
  evidenceCode?: string | undefined;
  evidenceFileName?: string | undefined;
  evidenceFileId?: string | undefined;
  auditNote: string;
}

async function resolveTenantId(): Promise<string> {
  return resolveAdminTenantId();
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const tenantId = await resolveTenantId();
  const response = await fetchWithSessionRefresh(`${API}${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      'X-Tenant-Id': tenantId,
      ...init.headers,
    },
  });
  const body =
    response.status === 204
      ? null
      : ((await response.json().catch(() => null)) as { detail?: string; data?: T } | null);
  if (!response.ok) {
    throw new Error(body?.detail || 'Không thể hoàn tất yêu cầu chỉ số điện nước.');
  }
  return (body?.data ?? null) as T;
}

export async function fetchMeterReadings(params?: {
  locked?: 'true' | 'false' | undefined;
  utility?: 'electricity' | 'water' | undefined;
  search?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}): Promise<ApiMeterReadingItem[]> {
  const query = new URLSearchParams();
  if (params?.locked) query.set('locked', params.locked);
  if (params?.utility) query.set('utility', params.utility);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<ApiMeterReadingItem[]>(`/me/meter-readings${suffix}`);
}

export async function fetchMeterReadingByIdApi(id: string): Promise<ApiMeterReadingItem> {
  const tenantId = await resolveTenantId();
  const response = await fetchWithSessionRefresh(`${API}/me/meter-readings/${id}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'X-Tenant-Id': tenantId,
    },
  });
  const body = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: ApiMeterReadingItem;
  } | null;
  if (!response.ok || !body?.data) {
    throw new Error(body?.detail || 'Không tải được chi tiết chỉ số điện nước.');
  }
  const etag = response.headers.get('ETag') ?? body.data.etag;
  return {
    ...body.data,
    ...(etag ? { etag } : {}),
  };
}

export async function fetchMeterReadingOptions(): Promise<ApiMeterReadingOptions> {
  return apiRequest<ApiMeterReadingOptions>('/me/meter-readings/options');
}

export async function fetchLatestMeterReading(
  roomId: string,
  utility: 'electricity' | 'water',
): Promise<ApiLatestReadingSuggestion> {
  const query = new URLSearchParams({ roomId, utility });
  return apiRequest<ApiLatestReadingSuggestion>(`/me/meter-readings/latest?${query.toString()}`);
}

export async function fetchMeterReadingSummary(): Promise<ApiMeterReadingSummary> {
  return apiRequest<ApiMeterReadingSummary>('/me/meter-readings/summary');
}

export async function createBillingPeriodApi(
  payload: CreateBillingPeriodPayload,
): Promise<ApiBillingPeriod> {
  return apiRequest<ApiBillingPeriod>('/me/billing-periods', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createMeterReadingApi(
  payload: CreateMeterReadingPayload,
): Promise<ApiMeterReadingItem> {
  return apiRequest<ApiMeterReadingItem>('/me/meter-readings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMeterReadingApi(
  id: string,
  payload: UpdateMeterReadingPayload,
  etag?: string,
): Promise<ApiMeterReadingItem> {
  return apiRequest<ApiMeterReadingItem>(`/me/meter-readings/${id}`, {
    method: 'PATCH',
    ...(etag ? { headers: { 'If-Match': etag } } : {}),
    body: JSON.stringify(payload),
  });
}

export interface UtilityEstimate {amountVnd:number;pricingMethod:string;unitPriceVnd:number|null}
export function fetchUtilityEstimate(utility:'electricity'|'water',consumption:number,billingPeriodId:string|undefined,readAt:string){
  const query=new URLSearchParams({utility,consumption:String(consumption),readAt});
  if(billingPeriodId)query.set('billingPeriodId',billingPeriodId);
  return apiRequest<UtilityEstimate|null>('/me/meter-readings/estimate?'+query.toString());
}
