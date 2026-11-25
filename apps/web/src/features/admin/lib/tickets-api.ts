import type {
  TicketCostAllocation,
  TicketPriority,
} from '@/features/admin/data/sample-portal-data';

const API = '/api/v1';

export type AdminTicketStatus =
  | 'new'
  | 'assigned'
  | 'in_progress'
  | 'awaiting_acceptance'
  | 'reopened'
  | 'completed'
  | 'cancelled';

export type OperatorTicketStatus =
  | 'new'
  | 'assigned'
  | 'in_progress'
  | 'awaiting_acceptance'
  | 'cancelled';

export type TicketSurchargeStatus = 'none' | 'unbilled' | 'billed';

export interface AdminTicketAttachment {
  id: string;
  mediaKind: 'image' | 'video';
  evidenceCode: string;
  fileName: string;
  mimeType: string;
  previewUrl?: string | undefined;
  byteSize?: number | undefined;
  durationSeconds?: number | null | undefined;
  createdAt: string;
}

export interface AdminTicketWorkLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  note: string;
  createdAt: string;
}

export interface AdminTicketItem {
  id: string;
  ticketNumber: string;
  roomId: string;
  roomCode: string;
  roomFloor: number;
  residentId: string | null;
  residentName: string | null;
  contractId: string | null;
  title: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: AdminTicketStatus;
  version: number;
  assigneeId: string | null;
  assigneeName: string | null;
  externalContractorNote: string | null;
  reportedByName: string | null;
  reportedByRole: string | null;
  evidencePreviewUrl: string | null;
  attachments: AdminTicketAttachment[];
  costVnd: number;
  costAllocation: TicketCostAllocation;
  surchargeStatus: TicketSurchargeStatus;
  surchargeInvoiceId: string | null;
  rating: number | null;
  acceptanceNote: string | null;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
  workLogs: AdminTicketWorkLog[];
}

export interface AdminTicketAssignee {
  id: string;
  displayName: string;
  role: string;
}

export interface AdminTicketRoomOption {
  id: string;
  code: string;
  floor: number;
  contractId: string | null;
  residentId: string | null;
  residentName: string | null;
}

export interface AdminTicketSummary {
  total: number;
  incomingCount: number;
  activeCount: number;
  awaitingAcceptanceCount: number;
  completedCount: number;
  cancelledCount: number;
  urgentOpenCount: number;
  averageRating: number | null;
}

export interface TicketsListResponse {
  tickets: AdminTicketItem[];
  summary: AdminTicketSummary;
  assignees: AdminTicketAssignee[];
  rooms: AdminTicketRoomOption[];
}

export interface TicketAttachmentUploadPayload {
  mediaKind: 'image' | 'video';
  evidenceCode: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm';
  dataUrl?: string | undefined;
  byteSize?: number | undefined;
  durationSeconds?: number | null | undefined;
}

export interface CreateAdminTicketPayload {
  roomId: string;
  title: string;
  description: string;
  category: string;
  priority: TicketPriority;
  assigneeId?: string | null | undefined;
  externalContractorNote?: string | null | undefined;
  attachments?: TicketAttachmentUploadPayload[] | undefined;
}

export class TicketsApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'TicketsApiError';
    this.status = status;
  }
}

export function isTicketConflictError(error: unknown): boolean {
  return error instanceof TicketsApiError && (error.status === 409 || error.status === 412);
}

export interface UpdateAdminTicketPayload {
  expectedVersion: number;
  status?: OperatorTicketStatus;
  assigneeId?: string | null;
  externalContractorNote?: string | null;
  costVnd?: number;
  costAllocation?: TicketCostAllocation;
  workLogNote?: string;
  cancelledReason?: string;
}

interface RawApiTicket {
  id: string;
  ticketNumber: string;
  roomId: string;
  roomCode: string;
  roomFloor: number;
  residentId: string | null;
  residentName: string | null;
  contractId: string | null;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  version: number;
  assigneeId: string | null;
  assigneeName: string | null;
  externalContractorNote: string | null;
  reportedByName: string | null;
  reportedByRole: string | null;
  evidencePreviewUrl: string | null;
  attachments: {
    id: string;
    mediaKind: string;
    evidenceCode: string;
    fileName: string;
    mimeType: string;
    previewUrl: string | null;
    byteSize: number | null;
    durationSeconds: number | null;
    createdAt: string;
  }[];
  costVnd: number;
  costAllocation: string;
  surchargeStatus: string;
  surchargeInvoiceId: string | null;
  rating: number | null;
  acceptanceNote: string | null;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
  workLogs: {
    id: string;
    actorId: string;
    actorName: string;
    action: string;
    note: string;
    createdAt: string;
  }[];
}

function formatViDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(
    date.getMonth() + 1,
  )}/${date.getFullYear()}`;
}

function normalizePriority(value: string): TicketPriority {
  if (value === 'low' || value === 'high' || value === 'urgent') return value;
  return 'normal';
}

function normalizeStatus(value: string): AdminTicketStatus {
  if (
    value === 'assigned' ||
    value === 'in_progress' ||
    value === 'awaiting_acceptance' ||
    value === 'reopened' ||
    value === 'completed' ||
    value === 'cancelled'
  ) {
    return value;
  }
  return 'new';
}

function normalizeCostAllocation(value: string): TicketCostAllocation {
  if (value === 'expense' || value === 'surcharge') return value;
  return 'none';
}

function normalizeSurchargeStatus(value: string): TicketSurchargeStatus {
  if (value === 'unbilled' || value === 'billed') return value;
  return 'none';
}

function mapApiTicket(item: RawApiTicket): AdminTicketItem {
  return {
    id: item.id,
    ticketNumber: item.ticketNumber,
    roomId: item.roomId,
    roomCode: item.roomCode,
    roomFloor: item.roomFloor,
    residentId: item.residentId,
    residentName: item.residentName,
    contractId: item.contractId,
    title: item.title,
    description: item.description,
    category: item.category,
    priority: normalizePriority(item.priority),
    status: normalizeStatus(item.status),
    version: item.version,
    assigneeId: item.assigneeId,
    assigneeName: item.assigneeName,
    externalContractorNote: item.externalContractorNote,
    reportedByName: item.reportedByName,
    reportedByRole: item.reportedByRole,
    evidencePreviewUrl: item.evidencePreviewUrl,
    attachments: item.attachments.map((att) => ({
      id: att.id,
      mediaKind: att.mediaKind === 'video' ? 'video' : 'image',
      evidenceCode: att.evidenceCode,
      fileName: att.fileName,
      mimeType: att.mimeType,
      previewUrl: att.previewUrl ?? undefined,
      byteSize: att.byteSize ?? undefined,
      durationSeconds: att.durationSeconds,
      createdAt: formatViDateTime(att.createdAt),
    })),
    costVnd: item.costVnd,
    costAllocation: normalizeCostAllocation(item.costAllocation),
    surchargeStatus: normalizeSurchargeStatus(item.surchargeStatus),
    surchargeInvoiceId: item.surchargeInvoiceId,
    rating: item.rating,
    acceptanceNote: item.acceptanceNote,
    cancelledReason: item.cancelledReason,
    createdAt: formatViDateTime(item.createdAt),
    updatedAt: formatViDateTime(item.updatedAt),
    workLogs: item.workLogs.map((log) => ({
      id: log.id,
      actorId: log.actorId,
      actorName: log.actorName,
      action: log.action,
      note: log.note,
      createdAt: formatViDateTime(log.createdAt),
    })),
  };
}

async function resolveTenantId(): Promise<string> {
  const savedId = window.localStorage.getItem('hkdn_tenant_id');
  const response = await fetch(`${API}/me/tenant-memberships`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const body = (await response.json().catch(() => null)) as
    | { detail?: string; data?: { tenantId: string; status: string }[] }
    | null;
  if (!response.ok) {
    throw new TicketsApiError(
      body?.detail ?? 'Phiên đăng nhập chưa sẵn sàng. Vui lòng đăng nhập lại.',
      response.status,
    );
  }
  const active = (body?.data ?? []).filter((m) => m.status === 'active');
  const matched = active.find((m) => m.tenantId === savedId) ?? active[0];
  if (!matched) {
    throw new TicketsApiError('Tài khoản chưa được gán cơ sở vận hành.', 403);
  }
  window.localStorage.setItem('hkdn_tenant_id', matched.tenantId);
  return matched.tenantId;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const tenantId = await resolveTenantId();
  const headers = new Headers(init.headers);
  headers.set('X-Tenant-Id', tenantId);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  const payload = (await response.json().catch(() => null)) as
    | ({ detail?: string; message?: string } & T)
    | null;

  if (!response.ok) {
    throw new TicketsApiError(
      payload?.detail ?? payload?.message ?? `Yêu cầu thất bại (${response.status}).`,
      response.status,
    );
  }
  return payload as T;
}

export async function fetchTicketsApi(): Promise<TicketsListResponse> {
  const res = await apiRequest<{
    data: RawApiTicket[];
    summary: AdminTicketSummary;
    assignees: AdminTicketAssignee[];
    rooms: AdminTicketRoomOption[];
  }>('/me/tickets');

  return {
    tickets: res.data.map(mapApiTicket),
    summary: res.summary,
    assignees: res.assignees,
    rooms: res.rooms,
  };
}

export async function fetchTicketByIdApi(id: string): Promise<AdminTicketItem> {
  const res = await apiRequest<{ data: RawApiTicket }>(`/me/tickets/${id}`);
  return mapApiTicket(res.data);
}

export async function createTicketApi(
  payload: CreateAdminTicketPayload,
): Promise<AdminTicketItem> {
  const res = await apiRequest<{ data: RawApiTicket }>('/me/tickets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapApiTicket(res.data);
}

export async function updateTicketApi(
  id: string,
  payload: UpdateAdminTicketPayload,
): Promise<AdminTicketItem> {
  const res = await apiRequest<{ data: RawApiTicket }>(`/me/tickets/${id}`, {
    method: 'PATCH',
    headers: {
      'If-Match': `W/"ticket-${id}-v${payload.expectedVersion}"`,
    },
    body: JSON.stringify(payload),
  });
  return mapApiTicket(res.data);
}

export async function addTicketWorkLogApi(
  id: string,
  payload: { expectedVersion: number; note: string },
): Promise<AdminTicketItem> {
  const res = await apiRequest<{ data: RawApiTicket }>(`/me/tickets/${id}/work-logs`, {
    method: 'POST',
    headers: {
      'If-Match': `W/"ticket-${id}-v${payload.expectedVersion}"`,
    },
    body: JSON.stringify(payload),
  });
  return mapApiTicket(res.data);
}
