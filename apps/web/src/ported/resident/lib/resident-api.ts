import { fetchWithSessionRefresh } from '@/features/admin/lib/tenant-context';
import type { PortalUser } from '@/ported/resident/lib/portal-auth';

const API_BASE = '/api/v1';

export function resolveResidentTenantId(user: PortalUser): string {
  const active = user.memberships.filter(
    (m) => m.role === 'resident' && m.status === 'active',
  );
  const saved =
    typeof window !== 'undefined' ? window.localStorage.getItem('hkdn_tenant_id') : null;
  return (
    active.find((m) => m.tenantId === saved)?.tenantId ??
    (active.length === 1 ? active[0]?.tenantId : '') ??
    ''
  );
}

export async function residentRequest<T>(
  tenantId: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!tenantId) {
    throw new Error('Không xác định được cơ sở đang thuê.');
  }
  const headers = new Headers(init.headers);
  headers.set('X-Tenant-Id', tenantId);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetchWithSessionRefresh(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers,
  });
  const body = (await res.json().catch(() => null)) as
    | { detail?: string; message?: string }
    | null;
  if (!res.ok) {
    throw new Error(
      body?.detail || body?.message || `Yêu cầu thất bại (HTTP ${res.status}).`,
    );
  }
  return body as T;
}

export async function downloadResidentInvoicePdf(
  tenantId: string,
  invoiceId: string,
  fileName: string,
): Promise<void> {
  if (!tenantId) {
    throw new Error('Không xác định được cơ sở đang thuê.');
  }
  const res = await fetchWithSessionRefresh(
    `${API_BASE}/me/invoices/${encodeURIComponent(invoiceId)}/pdf?format=pdf`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'X-Tenant-Id': tenantId,
        Accept: 'application/pdf',
      },
    },
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as
      | { detail?: string; message?: string }
      | null;
    throw new Error(
      body?.detail || body?.message || `Không tải được PDF hóa đơn (HTTP ${res.status}).`,
    );
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface ResidentDebtReminder {
  id: string;
  channel: string;
  reason: string;
  sentAt: string;
}

export interface ResidentDebtItem {
  invoiceId: string;
  invoiceNumber: string;
  roomCode: string;
  periodLabel: string;
  dueOn: string;
  currentTotalVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  overdueDays: number;
  status: string;
  reminders: ResidentDebtReminder[];
}

export interface ResidentDebtSummary {
  summary: {
    unpaidCount: number;
    overdueCount: number;
    totalOutstandingVnd: number;
  };
  items: ResidentDebtItem[];
}

export async function fetchResidentDebts(
  tenantId: string,
  signal?: AbortSignal,
): Promise<ResidentDebtSummary> {
  const res = await residentRequest<{ data: ResidentDebtSummary }>(
    tenantId,
    '/me/resident/debts',
    signal ? { signal } : {},
  );
  return res.data;
}

export type ResidentTicketStatus =
  | 'new'
  | 'assigned'
  | 'in_progress'
  | 'awaiting_acceptance'
  | 'reopened'
  | 'completed'
  | 'cancelled';

export type ResidentTicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface ResidentTicketAttachment {
  id: string;
  fileId: string | null;
  mediaKind: 'image' | 'video';
  evidenceCode: string;
  fileName: string;
  mimeType: string;
  previewUrl: string | null;
  byteSize: number | null;
  createdAt: string;
}

export interface ResidentTicketWorkLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  note: string;
  createdAt: string;
}

export interface ResidentTicketItem {
  id: string;
  ticketNumber: string;
  roomCode: string;
  roomFloor: number;
  title: string;
  description: string;
  category: string;
  priority: ResidentTicketPriority;
  status: ResidentTicketStatus;
  version: number;
  assigneeName: string | null;
  externalContractorNote: string | null;
  evidencePreviewUrl: string | null;
  attachments: ResidentTicketAttachment[];
  acceptanceNote: string | null;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
  workLogs: ResidentTicketWorkLog[];
}

export async function fetchResidentTickets(
  tenantId: string,
  signal?: AbortSignal,
): Promise<ResidentTicketItem[]> {
  const res = await residentRequest<{ data: ResidentTicketItem[] }>(
    tenantId,
    '/me/resident/tickets',
    signal ? { signal } : {},
  );
  return res.data;
}

export async function createResidentTicket(
  tenantId: string,
  payload: {
    title: string;
    description: string;
    category: string;
    priority: ResidentTicketPriority;
    attachments?: Array<{
      fileId: string;
      mediaKind: 'image' | 'video';
      fileName: string;
      mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm';
      byteSize: number;
      durationSeconds?: number;
    }>;
  },
): Promise<ResidentTicketItem> {
  const res = await residentRequest<{ data: ResidentTicketItem }>(
    tenantId,
    '/me/resident/tickets',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function submitResidentTicketAcceptance(
  tenantId: string,
  ticketId: string,
  payload: {
    expectedVersion: number;
    decision: 'completed' | 'reopened';
    rating?: number;
    note?: string;
  },
): Promise<ResidentTicketItem> {
  const res = await residentRequest<{ data: ResidentTicketItem }>(
    tenantId,
    `/me/resident/tickets/${encodeURIComponent(ticketId)}/acceptance`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}
