import type { InvoiceSampleItem } from '@/features/admin/data/sample-portal-data';

const API = '/api/v1';

export type DebtReminderChannel = 'in_app' | 'email';

export interface ApiDebtReminderItem {
  id: string;
  invoiceId?: string;
  invoiceNumber?: string;
  roomCode?: string;
  primaryPayer?: string;
  channel: DebtReminderChannel;
  reason: string;
  sentByName: string;
  sentAt: string;
}

export interface ApiDebtItem {
  invoiceId: string;
  invoiceNumber: string;
  roomId: string;
  roomCode: string;
  contractId: string;
  contractCode: string;
  residentId: string;
  primaryPayer: string;
  billingPeriodId: string;
  periodLabel: string;
  periodCode: string;
  dueOn: string;
  issuedAt: string;
  currentTotalVnd: number;
  priorDebtDisplayVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  overdueDays: number;
  status: 'overdue' | 'partially_paid' | 'issued';
  version: number;
  hasPendingExcess: boolean;
  pendingExcessVnd: number;
  reminderCount: number;
  lastRemindedAt: string | null;
  reminders: ApiDebtReminderItem[];
}

export interface ApiDebtSummary {
  unpaidCount: number;
  overdueCount: number;
  partialCount: number;
  issuedCount: number;
  totalOutstandingVnd?: number;
  totalOverdueVnd?: number;
  partialRemainingVnd?: number;
  pendingExcessCount?: number;
}

export interface ApiDebtsResponse {
  summary: ApiDebtSummary;
  items: ApiDebtItem[];
}

export interface SendDebtReminderPayload {
  invoiceId?: string | undefined;
  invoiceIds?: string[] | undefined;
  scope?: 'overdue' | 'all_unpaid' | undefined;
  channel: DebtReminderChannel;
  reason: string;
}

export interface SendDebtReminderResponse {
  idempotentReplay: boolean;
  sentCount: number;
  reminders: ApiDebtReminderItem[];
}

export interface ApiPaymentExceptionItem {
  paymentId: string;
  invoiceId: string;
  invoiceNumber: string;
  roomCode: string;
  primaryPayer: string;
  periodLabel: string;
  channel: string;
  amountVnd: number;
  allocatedVnd: number;
  excessVnd: number;
  receivedAt: string;
  evidenceCode: string;
  actorName: string;
  excessResolved: boolean;
  excessResolutionNote: string | null;
}

export interface ApiPaymentExceptionsResponse {
  pendingCount: number;
  totalPendingExcessVnd: number;
  items: ApiPaymentExceptionItem[];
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
    throw new Error(body?.detail || 'Không thể hoàn tất yêu cầu công nợ.');
  }
  return (body?.data ?? null) as T;
}

function formatApiDate(isoValue: string): string {
  const parts = isoValue.slice(0, 10).split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoValue;
}

export function formatReminderDateTime(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function mapApiDebtToInvoiceItem(item: ApiDebtItem): InvoiceSampleItem {
  return {
    id: item.invoiceId,
    invoiceNumber: item.invoiceNumber,
    roomCode: item.roomCode,
    contractCode: item.contractCode,
    primaryPayer: item.primaryPayer,
    billingPeriodId: item.billingPeriodId,
    periodLabel: item.periodLabel,
    issuedAt: item.issuedAt,
    currentTotalVnd: item.currentTotalVnd,
    priorDebtDisplayVnd: item.priorDebtDisplayVnd,
    paidVnd: item.paidVnd,
    outstandingVnd: item.outstandingVnd,
    dueOn: formatApiDate(item.dueOn),
    overdueDays: item.overdueDays,
    version: item.version,
    status: item.status,
    lines: [],
    payments: item.hasPendingExcess
      ? [
          {
            id: `pending-excess-${item.invoiceId}`,
            channel: 'bank_manual',
            amountVnd: item.paidVnd + item.pendingExcessVnd,
            allocatedVnd: item.paidVnd,
            excessVnd: item.pendingExcessVnd,
            receivedAt: item.issuedAt,
            reason: 'Thu thừa chờ xử lý',
            evidenceCode: 'EXCESS',
            actorName: '',
            excessResolved: false,
          },
        ]
      : [],
  };
}

export async function fetchDebtsApi(params?: {
  status?: 'overdue' | 'partially_paid' | 'issued' | undefined;
  overdueOnly?: boolean | undefined;
  roomId?: string | undefined;
  search?: string | undefined;
}): Promise<ApiDebtsResponse> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.overdueOnly) query.set('overdueOnly', 'true');
  if (params?.roomId) query.set('roomId', params.roomId);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<ApiDebtsResponse>(`/me/debts${suffix}`);
}

export async function sendDebtRemindersApi(
  payload: SendDebtReminderPayload,
  idempotencyKey?: string,
): Promise<SendDebtReminderResponse> {
  return apiRequest<SendDebtReminderResponse>('/me/debts/reminders', {
    method: 'POST',
    ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
    body: JSON.stringify(payload),
  });
}

export async function fetchDebtRemindersApi(invoiceId?: string): Promise<ApiDebtReminderItem[]> {
  const query = invoiceId ? `?invoiceId=${encodeURIComponent(invoiceId)}` : '';
  return apiRequest<ApiDebtReminderItem[]>(`/me/debts/reminders${query}`);
}

export async function fetchPaymentExceptionsApi(
  resolved: 'false' | 'true' | 'all' = 'false',
): Promise<ApiPaymentExceptionsResponse> {
  return apiRequest<ApiPaymentExceptionsResponse>(
    `/me/payment-exceptions?resolved=${encodeURIComponent(resolved)}`,
  );
}
