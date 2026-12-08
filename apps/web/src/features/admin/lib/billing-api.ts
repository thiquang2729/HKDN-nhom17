import type {
  InvoiceLineItem,
  InvoiceSampleItem,
  ManualPaymentRecord,
  PaymentChannel,
} from '@/features/admin/data/sample-portal-data';
import { formatVnd } from './format';
import { fetchWithSessionRefresh, resolveAdminTenantId } from './tenant-context';

const API = '/api/v1';

export interface ApiBillingPeriodItem {
  id: string;
  code: string;
  label: string;
  startsOn: string;
  endsOn: string;
  dueOn: string;
  status: string;
}

export interface ApiInvoiceMeterEvidence {
  readingId: string;
  utility: 'electricity' | 'water';
  previousValue: number;
  currentValue: number;
  consumption: number;
  unit: string;
  readAt: string;
  evidenceCode: string;
  evidencePreviewUrl: string | null;
}

export interface ApiInvoiceLine {
  id: string;
  kind: 'rent' | 'electricity' | 'water' | 'service' | 'surcharge';
  description: string;
  quantity: number;
  unitLabel: string;
  unitPriceVnd: number;
  amountVnd: number;
  meterEvidence: ApiInvoiceMeterEvidence | null;
}

export interface ApiInvoicePayment {
  id: string;
  channel: PaymentChannel;
  amountVnd: number;
  allocatedVnd: number;
  excessVnd: number;
  receivedAt: string;
  reason: string;
  externalReference: string | null;
  evidenceCode: string;
  evidenceFileName: string | null;
  evidencePreviewUrl: string | null;
  actorName: string;
  excessResolved: boolean;
  excessResolutionNote: string | null;
}

export interface ApiInvoiceItem {
  id: string;
  invoiceNumber: string;
  roomId: string;
  roomCode: string;
  contractId: string;
  contractCode: string;
  residentId: string;
  primaryPayer: string;
  billingPeriodId: string;
  periodLabel: string;
  issuedAt: string;
  currentTotalVnd: number;
  priorDebtDisplayVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  dueOn: string;
  overdueDays: number;
  version: number;
  status: 'paid' | 'partially_paid' | 'issued' | 'overdue' | 'void';
  lines: ApiInvoiceLine[];
  payments: ApiInvoicePayment[];
}

export interface ApiInvoicePreflight {
  billingPeriod: {
    id: string;
    code: string;
    label: string;
    dueOn: string;
  };
  tariffsReady: boolean;
  missingTariffs: string[];
  ready: Array<{
    contractId: string;
    contractCode: string;
    roomId: string;
    roomCode: string;
    primaryPayer: string;
    rentAmountVnd?: number;
    electricityConsumption: number;
    waterConsumption: number;
    unbilledSurchargeVnd?: number;
    unbilledSurchargeCount?: number;
    estimatedTotalVnd?: number;
  }>;
  pendingMeter: Array<{
    contractId: string;
    contractCode: string;
    roomId: string;
    roomCode: string;
    primaryPayer: string;
    missingUtilities: string[];
  }>;
  alreadyIssued: Array<{
    contractId: string;
    roomCode: string;
    primaryPayer: string;
    invoiceNumber: string;
    status: string;
  }>;
}

export interface ApiInvoiceSummary {
  counts: {
    total: number;
    paid: number;
    partially_paid: number;
    issued: number;
    overdue: number;
    void: number;
  };
  reconciliationSeries?: Array<{
    monthKey: string;
    monthLabel: string;
    issuedVnd: number;
    collectedVnd: number;
  }>;
  totalIssuedVnd?: number;
  totalCollectedVnd?: number;
  totalOutstandingVnd?: number;
}

export interface ApiBatchIssueResult {
  issued: ApiInvoiceItem[];
  skippedPendingMeter: Array<{ contractId: string; roomCode: string; reason: string }>;
  skippedAlreadyIssued: Array<{ contractId: string; roomCode: string; invoiceNumber: string }>;
}

export interface ApiInvoicePdfPayload {
  documentType: string;
  generatedAt: string;
  organizationName: string;
  organizationAddress: string;
  invoice: ApiInvoiceItem;
}

export interface RecordPaymentPayload {
  idempotencyKey: string;
  expectedVersion: number;
  paymentRequestId?: string | undefined;
  channel: PaymentChannel;
  amountVnd: number;
  receivedAt?: string | undefined;
  reason: string;
  externalReference?: string | undefined;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidenceFileId?: string | undefined;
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
    throw new Error(body?.detail || 'Không thể hoàn tất yêu cầu hóa đơn thu phí.');
  }
  return (body?.data ?? null) as T;
}

function formatApiDateTime(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatApiDate(isoValue: string): string {
  const parts = isoValue.slice(0, 10).split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoValue;
}

export function mapApiInvoiceToUi(inv: ApiInvoiceItem): InvoiceSampleItem {
  const lines: InvoiceLineItem[] = inv.lines.map((l) => ({
    id: l.id,
    kind: l.kind,
    description: l.description,
    quantity: l.quantity,
    unitLabel: l.unitLabel,
    unitPriceVnd: l.unitPriceVnd,
    amountVnd: l.amountVnd,
    meterEvidence: l.meterEvidence
      ? {
          readingId: l.meterEvidence.readingId,
          utility: l.meterEvidence.utility,
          previousValue: l.meterEvidence.previousValue,
          currentValue: l.meterEvidence.currentValue,
          consumption: l.meterEvidence.consumption,
          unit: l.meterEvidence.unit === 'm³' ? 'm³' : 'kWh',
          readAt: formatApiDateTime(l.meterEvidence.readAt),
          evidenceCode: l.meterEvidence.evidenceCode,
          evidencePreviewUrl: l.meterEvidence.evidencePreviewUrl ?? undefined,
        }
      : undefined,
  }));

  const payments: ManualPaymentRecord[] = inv.payments.map((p) => ({
    id: p.id,
    channel: p.channel,
    amountVnd: p.amountVnd,
    allocatedVnd: p.allocatedVnd,
    excessVnd: p.excessVnd,
    receivedAt: formatApiDateTime(p.receivedAt),
    reason: p.reason,
    externalReference: p.externalReference ?? undefined,
    evidenceCode: p.evidenceCode,
    evidenceFileName: p.evidenceFileName ?? undefined,
    evidencePreviewUrl: p.evidencePreviewUrl ?? undefined,
    actorName: p.actorName,
    excessResolved: p.excessResolved,
    excessResolutionNote: p.excessResolutionNote ?? undefined,
  }));

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    roomCode: inv.roomCode,
    contractCode: inv.contractCode,
    primaryPayer: inv.primaryPayer,
    billingPeriodId: inv.billingPeriodId,
    periodLabel: inv.periodLabel,
    issuedAt: formatApiDateTime(inv.issuedAt),
    currentTotalVnd: inv.currentTotalVnd,
    priorDebtDisplayVnd: inv.priorDebtDisplayVnd,
    paidVnd: inv.paidVnd,
    outstandingVnd: inv.outstandingVnd,
    dueOn: formatApiDate(inv.dueOn),
    overdueDays: inv.overdueDays,
    version: inv.version,
    status: inv.status,
    lines,
    payments,
  };
}

export async function fetchInvoicesApi(params?: {
  billingPeriodId?: string | undefined;
  status?: string | undefined;
  search?: string | undefined;
}): Promise<ApiInvoiceItem[]> {
  const query = new URLSearchParams();
  if (params?.billingPeriodId) query.set('billingPeriodId', params.billingPeriodId);
  if (params?.status) query.set('status', params.status);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  query.set('pageSize', '200');
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<ApiInvoiceItem[]>(`/me/invoices${suffix}`);
}

export async function fetchInvoiceByIdApi(invoiceId: string): Promise<ApiInvoiceItem> {
  return apiRequest<ApiInvoiceItem>(`/me/invoices/${invoiceId}`);
}

export async function fetchInvoiceSummaryApi(): Promise<ApiInvoiceSummary> {
  return apiRequest<ApiInvoiceSummary>('/me/invoices/summary');
}

export async function fetchBillingPeriodsApi(): Promise<ApiBillingPeriodItem[]> {
  return apiRequest<ApiBillingPeriodItem[]>('/me/billing-periods');
}

export async function fetchInvoicePreflightApi(
  billingPeriodId: string,
): Promise<ApiInvoicePreflight> {
  const query = new URLSearchParams({ billingPeriodId });
  return apiRequest<ApiInvoicePreflight>(`/me/invoices/preflight?${query.toString()}`);
}

export async function issueInvoiceBatchApi(payload: {
  billingPeriodId: string;
  contractIds?: string[] | undefined;
}): Promise<ApiBatchIssueResult> {
  return apiRequest<ApiBatchIssueResult>('/me/invoices/batch', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function voidInvoiceApi(
  invoiceId: string,
  reason: string,
  version: number,
): Promise<ApiInvoiceItem> {
  return apiRequest<ApiInvoiceItem>(`/me/invoices/${invoiceId}/void`, {
    method: 'POST',
    headers: {
      'If-Match': `W/"inv-${invoiceId}-v${version}"`,
    },
    body: JSON.stringify({ reason }),
  });
}

export async function fetchInvoicePdfPayloadApi(
  invoiceId: string,
): Promise<ApiInvoicePdfPayload> {
  return apiRequest<ApiInvoicePdfPayload>(`/me/invoices/${invoiceId}/pdf`);
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSafePrintableInvoiceHtml(payload: ApiInvoicePdfPayload): string {
  const inv = payload.invoice;
  const linesHtml = inv.lines
    .map(
      (l) =>
        `<tr><td style="padding:8px 6px;border-bottom:1px solid #e4e8ea">${escapeHtml(l.description)}</td><td style="padding:8px 6px;border-bottom:1px solid #e4e8ea;text-align:right;font-variant-numeric:tabular-nums">${escapeHtml(l.quantity)} ${escapeHtml(l.unitLabel)}</td><td style="padding:8px 6px;border-bottom:1px solid #e4e8ea;text-align:right;font-variant-numeric:tabular-nums">${escapeHtml(formatVnd(l.unitPriceVnd))}</td><td style="padding:8px 6px;border-bottom:1px solid #e4e8ea;text-align:right;font-variant-numeric:tabular-nums"><strong>${escapeHtml(formatVnd(l.amountVnd))}</strong></td></tr>`,
    )
    .join('');

  const priorDebtRow =
    inv.priorDebtDisplayVnd > 0
      ? `<p style="text-align:right;color:#6e7b84;margin:4px 0">Nợ cũ tham chiếu (thuộc hóa đơn gốc): ${escapeHtml(formatVnd(inv.priorDebtDisplayVnd))}</p>`
      : '';

  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtml(inv.invoiceNumber)}</title></head><body style="font-family:'Be Vietnam Pro',system-ui,sans-serif;max-width:740px;margin:28px auto;padding:0 16px;color:#26343d"><h2 style="margin:0;color:#18364c">${escapeHtml(payload.organizationName)}</h2><p style="color:#6e7b84;margin:4px 0 16px">${escapeHtml(payload.organizationAddress)}</p><hr style="border:none;border-top:1px solid #e4e8ea"/><h3>HÓA ĐƠN THU PHÍ · ${escapeHtml(inv.invoiceNumber)}</h3><p style="margin:6px 0">Phòng: <strong>${escapeHtml(inv.roomCode)}</strong> · Hợp đồng: <strong>${escapeHtml(inv.contractCode)}</strong> · Cư dân: <strong>${escapeHtml(inv.primaryPayer)}</strong></p><p style="margin:6px 0;color:#6e7b84">Kỳ: ${escapeHtml(inv.periodLabel)} · Hạn thanh toán: <strong>${escapeHtml(formatApiDate(inv.dueOn))}</strong></p><table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:14px"><thead><tr style="background:#f6f7f8"><th style="padding:8px 6px;text-align:left">Khoản mục</th><th style="padding:8px 6px;text-align:right">SL</th><th style="padding:8px 6px;text-align:right">Đơn giá</th><th style="padding:8px 6px;text-align:right">Thành tiền</th></tr></thead><tbody>${linesHtml}</tbody></table><p style="text-align:right;font-size:16px;margin:16px 0 4px"><strong>Tổng nghĩa vụ kỳ mới: ${escapeHtml(formatVnd(inv.currentTotalVnd))}</strong></p>${priorDebtRow}<p style="text-align:right;color:#6e7b84;margin:4px 0">Đã thu phân bổ: ${escapeHtml(formatVnd(inv.paidVnd))} · Còn nợ hóa đơn này: <strong style="color:#26343d">${escapeHtml(formatVnd(inv.outstandingVnd))}</strong></p><script>window.addEventListener('load',function(){window.focus();window.print();});</script></body></html>`;
}

export function openPrintableInvoicePdf(
  payload: ApiInvoicePdfPayload,
): 'opened' | 'downloaded' {
  const html = buildSafePrintableInvoiceHtml(payload);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  // Do NOT pass 'noopener,noreferrer' here because modern browsers return null even when tab opens.
  // Opening a same-origin blob: URL is completely isolated from external origins.
  const win = window.open(blobUrl, '_blank');
  if (win) {
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return 'opened';
  }

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `${payload.invoice.invoiceNumber}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  return 'downloaded';
}

export async function recordManualPaymentApi(
  invoiceId: string,
  payload: RecordPaymentPayload,
): Promise<{
  idempotentReplay: boolean;
  payment: { id: string; allocatedVnd: number; excessVnd: number };
  invoice?: { id: string; paidVnd: number; outstandingVnd: number; status: string; version: number };
}> {
  return apiRequest(`/me/invoices/${invoiceId}/payments`, {
    method: 'POST',
    headers: {
      'If-Match': `W/"inv-${invoiceId}-v${payload.expectedVersion}"`,
    },
    body: JSON.stringify(payload),
  });
}

export async function resolvePaymentExcessApi(
  paymentId: string,
  note: string,
): Promise<{ id: string; excessResolved: boolean; excessResolutionNote: string }> {
  return apiRequest(`/me/payments/${paymentId}/resolve-excess`, {
    method: 'PATCH',
    body: JSON.stringify({ note }),
  });
}
