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
  rooms: ApiRoomOption[];
  billingPeriods: ApiBillingPeriod[];
  contracts: ApiContractOption[];
}

export interface ApiMeterReadingItem {
  id: string;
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
  evidenceFileName: string | null;
  evidencePreviewUrl: string | null;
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
  series: ApiUtilitySeriesPoint[];
  latestMonth: ApiUtilitySeriesPoint | null;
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
  evidenceDataUrl: string;
  auditNote?: string | undefined;
}

export interface UpdateMeterReadingPayload {
  previousValue?: number | undefined;
  currentValue: number;
  readAt?: string | undefined;
  evidenceCode?: string | undefined;
  evidenceFileName?: string | undefined;
  evidenceDataUrl?: string | undefined;
  auditNote: string;
}

async function resolveTenantId(): Promise<string> {
  const savedId = window.localStorage.getItem('hkdn_tenant_id');
  const response = await fetch(`${API}/me/tenant-memberships`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const result = (await response.json().catch(() => null)) as
    | { detail?: string; data?: Array<{ tenantId: string; status: string }> }
    | null;
  if (!response.ok) {
    throw new Error(result?.detail || 'Vui lòng đăng nhập lại.');
  }
  const active = (result?.data ?? []).filter((item) => item.status === 'active');
  if (savedId && active.some((item) => item.tenantId === savedId)) {
    return savedId;
  }
  if (active.length === 0) {
    throw new Error('Tài khoản chưa được gán vào cơ sở nào.');
  }
  const chosen = active[0]!.tenantId;
  window.localStorage.setItem('hkdn_tenant_id', chosen);
  return chosen;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const tenantId = await resolveTenantId();
  const response = await fetch(`${API}${path}`, {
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
}): Promise<ApiMeterReadingItem[]> {
  const query = new URLSearchParams();
  if (params?.locked) query.set('locked', params.locked);
  if (params?.utility) query.set('utility', params.utility);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<ApiMeterReadingItem[]>(`/me/meter-readings${suffix}`);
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
): Promise<ApiMeterReadingItem> {
  return apiRequest<ApiMeterReadingItem>(`/me/meter-readings/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
