import type {
  CashFlowMonthlyPoint,
  CashLedgerSampleItem,
} from '@/features/admin/data/sample-portal-data';

const API = '/api/v1';

export type ApiCashLedgerSourceKind = 'payment' | 'ticket' | 'adjustment' | 'manual';

export interface ApiCashLedgerEntry {
  id: string;
  occurredAt: string;
  direction: 'in' | 'out';
  category: string;
  sourceKind: ApiCashLedgerSourceKind;
  description: string;
  detail: string | null;
  amountVnd: number;
  actorName: string;
  channelLabel: string;
  evidenceCode: string;
  evidenceFileName: string | null;
  evidencePreviewUrl: string | null;
  sourceInvoiceId: string | null;
  sourcePaymentId: string | null;
  sourceTicketId: string | null;
  adjustedFromId?: string | null;
  adjustedTotalVnd?: number;
  remainingAdjustableVnd?: number;
  canAdjust?: boolean;
  createdAt: string;
}

export interface ApiCashLedgerSummary {
  totalInVnd: number;
  totalOutVnd: number;
  netCashVnd: number;
  inCount: number;
  outCount: number;
  totalCount: number;
}

export interface ApiMonthlyCashFlowPoint {
  monthKey: string;
  monthLabel: string;
  inflowVnd: number;
  outflowVnd: number;
  netVnd: number;
}

export interface ApiCashLedgerResponse {
  summary: ApiCashLedgerSummary;
  monthlySeries: ApiMonthlyCashFlowPoint[];
  entries: ApiCashLedgerEntry[];
}

export interface CreateCashLedgerEntryPayload {
  direction: 'in' | 'out' | 'income' | 'expense';
  category: string;
  description: string;
  detail?: string | undefined;
  amountVnd: number;
  occurredAt?: string | undefined;
  channelLabel?: string | undefined;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidenceDataUrl?: string | undefined;
}

export interface AdjustCashLedgerEntryPayload {
  amountVnd?: number | undefined;
  reason: string;
  occurredAt?: string | undefined;
  channelLabel?: string | undefined;
  evidenceCode?: string | undefined;
  evidenceFileName?: string | undefined;
  evidenceDataUrl?: string | undefined;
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
    throw new Error(body?.detail || 'Không thể hoàn tất yêu cầu sổ quỹ.');
  }
  return (body?.data ?? null) as T;
}

export function formatCashLedgerDateTime(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function mapApiCashEntryToUi(entry: ApiCashLedgerEntry): CashLedgerSampleItem {
  return {
    id: entry.id,
    occurredAt: formatCashLedgerDateTime(entry.occurredAt),
    direction: entry.direction,
    category: entry.category,
    description: entry.description,
    detail: entry.detail ?? entry.category,
    amountVnd: entry.amountVnd,
    actorName: entry.actorName,
    channelLabel: entry.channelLabel,
    evidenceCode: entry.evidenceCode,
    evidenceFileName: entry.evidenceFileName ?? undefined,
    evidencePreviewUrl: entry.evidencePreviewUrl ?? undefined,
  };
}

export function mapApiMonthlySeriesToUi(
  series: ReadonlyArray<ApiMonthlyCashFlowPoint>,
): CashFlowMonthlyPoint[] {
  return series.map((item) => {
    const [year, month] = item.monthKey.split('-');
    const shortMonth = `T${Number(month)}/${year?.slice(-2) ?? ''}`;
    return {
      month: shortMonth,
      inflowVnd: item.inflowVnd,
      outflowVnd: item.outflowVnd,
    };
  });
}

export async function fetchCashLedgerApi(params?: {
  direction?: 'all' | 'in' | 'out' | undefined;
  source?: 'all' | ApiCashLedgerSourceKind | undefined;
  from?: string | undefined;
  to?: string | undefined;
  search?: string | undefined;
}): Promise<ApiCashLedgerResponse> {
  const query = new URLSearchParams();
  if (params?.direction && params.direction !== 'all') query.set('direction', params.direction);
  if (params?.source && params.source !== 'all') query.set('source', params.source);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<ApiCashLedgerResponse>(`/me/cash-ledger${suffix}`);
}

export async function createCashLedgerEntryApi(
  payload: CreateCashLedgerEntryPayload,
  idempotencyKey?: string,
): Promise<ApiCashLedgerEntry & { idempotentReplay: boolean }> {
  return apiRequest<ApiCashLedgerEntry & { idempotentReplay: boolean }>('/me/cash-ledger', {
    method: 'POST',
    ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
    body: JSON.stringify(payload),
  });
}

export async function adjustCashLedgerEntryApi(
  entryId: string,
  payload: AdjustCashLedgerEntryPayload,
  idempotencyKey?: string,
): Promise<ApiCashLedgerEntry & { adjustedFromId: string; idempotentReplay: boolean }> {
  return apiRequest<ApiCashLedgerEntry & { adjustedFromId: string; idempotentReplay: boolean }>(
    `/me/cash-ledger/${entryId}/adjust`,
    {
      method: 'POST',
      ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
      body: JSON.stringify(payload),
    },
  );
}
