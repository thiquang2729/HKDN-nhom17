import {
  AdminTenantResolutionError,
  fetchWithSessionRefresh,
  resolveAdminTenantId,
} from './tenant-context';

const API = '/api/v1';

export class ComplianceApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ComplianceApiError';
  }
}

export type RegistrationType = 'temporary_residence' | 'stay_notification';
export type RegistrationStatus =
  | 'unregistered'
  | 'notified'
  | 'registered'
  | 'deregistered';
export type ExportTemplateVersion = 'asm_v1' | 'ct01_summary_v1';
export type ComplianceAlertKind =
  | 'deregistration_needed'
  | 'expired'
  | 'expiring_soon'
  | 'overdue_30d'
  | 'stay_notification_due'
  | 'ok';

export interface ApiComplianceResidentItem {
  residentId: string;
  displayName: string;
  email: string;
  phone: string | null;
  residentStatus: string;
  maskedNationalId: string;
  hasActiveStay: boolean;
  isPrimaryPayer: boolean;
  contractId: string | null;
  contractNumber: string | null;
  contractStatus: string | null;
  roomId: string | null;
  roomCode: string | null;
  floor: number | null;
  startsOn: string | null;
  endsOn: string | null;
  registrationType: RegistrationType;
  status: RegistrationStatus;
  registeredOn: string | null;
  expiresOn: string | null;
  declarationCode: string | null;
  policeAuthority: string | null;
  reason: string | null;
  note: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
  daysSinceMoveIn: number | null;
  daysUntilExpiry: number | null;
  plannedStayDays: number | null;
  alertKind: ComplianceAlertKind;
  alertLabel: string;
  needsAction: boolean;
}

export interface ApiComplianceSummary {
  totalActiveResidents: number;
  registeredCount: number;
  notifiedCount: number;
  unregisteredCount: number;
  overdue30dCount: number;
  expiringOrExpiredCount: number;
  deregistrationNeededCount: number;
  actionNeededCount: number;
}

export interface ApiComplianceResidentsResponse {
  facility: {
    id: string;
    name: string;
    address: string;
  };
  summary: ApiComplianceSummary;
  filterOptions: {
    floors: number[];
    rooms: Array<{ id: string; code: string; floor: number }>;
  };
  items: ApiComplianceResidentItem[];
}

export interface UpsertResidenceRegistrationPayload {
  registrationType: RegistrationType;
  status: RegistrationStatus;
  registeredOn?: string | null | undefined;
  expiresOn?: string | null | undefined;
  declarationCode?: string | null | undefined;
  policeAuthority?: string | null | undefined;
  reason?: string | null | undefined;
  note?: string | null | undefined;
}

export interface ApiCt01Data {
  residentId: string;
  fullName: string;
  nationalId: string;
  phone: string | null;
  email: string;
  dateOfBirth: string | null;
  gender: string | null;
  permanentAddress: string | null;
  placeOfBirth: string | null;
  hometown: string | null;
  ethnicity: string | null;
  religion: string | null;
  nationality: string | null;
  facilityName: string;
  facilityAddress: string;
  roomCode: string | null;
  floor: number | null;
  startsOn: string | null;
  endsOn: string | null;
  ownerName: string;
  ownerPhone: string | null;
  policeAuthority: string | null;
  registrationType: RegistrationType;
  status: RegistrationStatus;
  registeredOn: string | null;
  expiresOn: string | null;
  declarationCode: string | null;
  reason: string;
  generatedAt: string;
}

export interface ApiResidenceExportJob {
  id: string;
  templateVersion: ExportTemplateVersion;
  filters?: Record<string, unknown> | undefined;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  rowCount: number;
  fileId: string | null;
  fileName: string | null;
  byteSize: number | null;
  requestedByName: string;
  errorMessage: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface CreateResidenceExportPayload {
  templateVersion: ExportTemplateVersion;
  from?: string | undefined;
  to?: string | undefined;
  floor?: number | undefined;
  roomId?: string | undefined;
  status?: RegistrationStatus | undefined;
  includeDeparted?: boolean | undefined;
}

async function resolveTenantId(): Promise<string> {
  try {
    return await resolveAdminTenantId();
  } catch (err) {
    if (err instanceof AdminTenantResolutionError) {
      throw new ComplianceApiError(err.status, err.message);
    }
    throw new ComplianceApiError(
      403,
      err instanceof Error ? err.message : 'Tài khoản chưa được gán vào cơ sở nào.',
    );
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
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
  const body = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: T;
  } | null;
  if (!response.ok) {
    throw new ComplianceApiError(
      response.status,
      body?.detail || 'Không thể xử lý yêu cầu đăng ký tạm trú.',
    );
  }
  return body!.data as T;
}

export async function fetchComplianceResidentsApi(filters?: {
  search?: string | undefined;
  floor?: number | undefined;
  roomId?: string | undefined;
  status?: RegistrationStatus | undefined;
  alert?: string | undefined;
}): Promise<ApiComplianceResidentsResponse> {
  const query = new URLSearchParams();
  if (filters?.search?.trim()) query.set('search', filters.search.trim());
  if (filters?.floor !== undefined) query.set('floor', String(filters.floor));
  if (filters?.roomId) query.set('roomId', filters.roomId);
  if (filters?.status) query.set('status', filters.status);
  if (filters?.alert && filters.alert !== 'all') query.set('alert', filters.alert);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return requestJson<ApiComplianceResidentsResponse>(`/me/compliance/residents${suffix}`);
}

export async function upsertResidenceRegistrationApi(
  residentId: string,
  payload: UpsertResidenceRegistrationPayload,
): Promise<void> {
  await requestJson(`/me/compliance/residents/${residentId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchCt01DataApi(residentId: string): Promise<ApiCt01Data> {
  return requestJson<ApiCt01Data>(`/me/compliance/residents/${residentId}/ct01`);
}

export async function fetchResidenceExportsApi(): Promise<ApiResidenceExportJob[]> {
  return requestJson<ApiResidenceExportJob[]>('/me/compliance/exports');
}

export async function createResidenceExportApi(
  payload: CreateResidenceExportPayload,
  idempotencyKey?: string,
): Promise<ApiResidenceExportJob> {
  return requestJson<ApiResidenceExportJob>('/me/compliance/exports', {
    method: 'POST',
    ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
    body: JSON.stringify(payload),
  });
}

export async function downloadResidenceExportApi(exportJobId: string): Promise<{
  fileName: string;
}> {
  const result = await requestJson<{
    url: string;
    fileName: string;
    byteSize: number;
    expiresInSeconds: number;
  }>(`/me/compliance/exports/${exportJobId}/download-url`);

  const anchor = document.createElement('a');
  anchor.href = result.url;
  anchor.download = result.fileName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  return { fileName: result.fileName };
}
