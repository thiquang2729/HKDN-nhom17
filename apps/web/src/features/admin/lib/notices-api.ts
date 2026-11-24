import type {
  NoticeAttachmentItem,
  NoticeAudience,
  NoticeImportance,
  NoticeRecipientReadItem,
  NoticeResidentDirectoryItem,
  NoticeRevisionItem,
  NoticeSampleItem,
  NoticeStatus,
} from '@/features/admin/data/sample-portal-data';

const API = '/api/v1';

export interface ApiNoticeAttachment {
  id: string;
  evidenceCode: string;
  fileName: string;
  dataUrl: string | null;
  byteSize: number | null;
}

export interface ApiNoticeRevision {
  version: number;
  title: string;
  body: string;
  importance: string;
  targetScope: string;
  changeNote: string;
  actorName: string;
  occurredAt: string;
}

export interface ApiNoticeItem {
  id: string;
  title: string;
  body: string;
  importance: string;
  targetScope: string;
  targetFilter: string | null;
  status: string;
  revision: number;
  publishedByName: string;
  createdAt: string;
  publishedAt: string | null;
  visibleFrom: string | null;
  expiresAt: string | null;
  updatedAt: string;
  withdrawnAt: string | null;
  withdrawnByName: string | null;
  withdrawalReason: string | null;
  recipientIds: string[];
  recipients: NoticeRecipientReadItem[];
  readCount: number;
  attachments: ApiNoticeAttachment[];
  revisions: ApiNoticeRevision[];
}

export interface ApiNoticeSummary {
  total: number;
  published: number;
  draft: number;
  withdrawn: number;
  activeEmergency: number;
  totalDelivered: number;
  totalRead: number;
  readPercent: number;
}

export interface NoticesListResponse {
  notices: NoticeSampleItem[];
  summary: ApiNoticeSummary;
  residentDirectory: NoticeResidentDirectoryItem[];
}

export interface CreateNoticeApiPayload {
  title: string;
  body: string;
  importance: NoticeImportance;
  targetScope: NoticeAudience;
  residentIds: string[];
  attachments: {
    evidenceCode: string;
    fileName: string;
    dataUrl?: string | null;
    byteSize?: number | null;
  }[];
  publishImmediately: boolean;
  visibleFrom?: string | null;
  expiresAt?: string | null;
}

export interface ReviseNoticeApiPayload {
  title: string;
  body: string;
  importance: NoticeImportance;
  targetScope: NoticeAudience;
  residentIds: string[];
  attachments: {
    evidenceCode: string;
    fileName: string;
    dataUrl?: string | null;
    byteSize?: number | null;
  }[];
  changeNote?: string | undefined;
  visibleFrom?: string | null;
  expiresAt?: string | null;
}

function formatViDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(
    date.getMonth() + 1,
  )}/${date.getFullYear()}`;
}

function normalizeImportance(value: string): NoticeImportance {
  return value === 'emergency' ? 'emergency' : 'normal';
}

function normalizeAudience(value: string): NoticeAudience {
  return value === 'all_residents' ? 'all_residents' : 'selected_residents';
}

function normalizeStatus(value: string): NoticeStatus {
  if (value === 'published' || value === 'withdrawn') return value;
  return 'draft';
}

export function mapApiNoticeToSampleItem(item: ApiNoticeItem): NoticeSampleItem {
  const attachments: NoticeAttachmentItem[] = item.attachments.map((att) => ({
    id: att.id,
    evidenceCode: att.evidenceCode,
    fileName: att.fileName,
    previewUrl: att.dataUrl ?? undefined,
    byteSize: att.byteSize ?? undefined,
  }));

  const revisions: NoticeRevisionItem[] = item.revisions.map((rev) => ({
    version: rev.version,
    title: rev.title,
    body: rev.body,
    importance: normalizeImportance(rev.importance),
    audience: normalizeAudience(rev.targetScope),
    actorName: rev.actorName,
    occurredAt: formatViDateTime(rev.occurredAt) ?? rev.occurredAt,
    changeNote: rev.changeNote,
  }));

  return {
    id: item.id,
    title: item.title,
    body: item.body,
    importance: normalizeImportance(item.importance),
    audience: normalizeAudience(item.targetScope),
    status: normalizeStatus(item.status),
    version: item.revision,
    authorName: item.publishedByName,
    createdAt: formatViDateTime(item.createdAt) ?? item.createdAt,
    updatedAt: formatViDateTime(item.updatedAt) ?? item.updatedAt,
    publishedAt: formatViDateTime(item.publishedAt),
    visibleFrom: item.visibleFrom ?? null,
    expiresAt: item.expiresAt ?? null,
    visibleFromLabel: formatViDateTime(item.visibleFrom),
    expiresAtLabel: formatViDateTime(item.expiresAt),
    withdrawnAt: formatViDateTime(item.withdrawnAt),
    withdrawnBy: item.withdrawnByName ?? undefined,
    withdrawalReason: item.withdrawalReason ?? undefined,
    recipientIds: item.recipientIds,
    recipients: item.recipients.map((r) => ({
      ...r,
      readAt: formatViDateTime(r.readAt),
    })),
    attachments,
    revisions,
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
    throw new Error(
      body?.detail ?? 'Phiên đăng nhập chưa sẵn sàng. Vui lòng đăng nhập lại.',
    );
  }
  const active = (body?.data ?? []).filter((m) => m.status === 'active');
  const matched = active.find((m) => m.tenantId === savedId) ?? active[0];
  if (!matched) {
    throw new Error('Tài khoản chưa được gán cơ sở vận hành.');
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
    throw new Error(
      payload?.detail ?? payload?.message ?? `Yêu cầu thất bại (${response.status}).`,
    );
  }
  return payload as T;
}

export async function fetchNotices(): Promise<NoticesListResponse> {
  const res = await apiRequest<{
    data: ApiNoticeItem[];
    summary: ApiNoticeSummary;
    residentDirectory: NoticeResidentDirectoryItem[];
  }>('/me/notices');

  return {
    notices: res.data.map(mapApiNoticeToSampleItem),
    summary: res.summary,
    residentDirectory: res.residentDirectory,
  };
}

export async function createNoticeApi(
  payload: CreateNoticeApiPayload,
): Promise<NoticeSampleItem> {
  const res = await apiRequest<{ data: ApiNoticeItem }>('/me/notices', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapApiNoticeToSampleItem(res.data);
}

export async function reviseNoticeApi(
  id: string,
  payload: ReviseNoticeApiPayload,
): Promise<NoticeSampleItem> {
  const res = await apiRequest<{ data: ApiNoticeItem }>(`/me/notices/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return mapApiNoticeToSampleItem(res.data);
}

export async function publishNoticeApi(id: string): Promise<NoticeSampleItem> {
  const res = await apiRequest<{ data: ApiNoticeItem }>(`/me/notices/${id}/publish`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return mapApiNoticeToSampleItem(res.data);
}

export async function withdrawNoticeApi(
  id: string,
  reason: string,
): Promise<NoticeSampleItem> {
  const res = await apiRequest<{ data: ApiNoticeItem }>(`/me/notices/${id}/withdraw`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return mapApiNoticeToSampleItem(res.data);
}

export async function deleteDraftNoticeApi(id: string): Promise<void> {
  await apiRequest<{ data: { id: string; deleted: boolean } }>(`/me/notices/${id}`, {
    method: 'DELETE',
  });
}
