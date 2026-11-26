import {
  AdminTenantResolutionError,
  fetchWithSessionRefresh,
  resolveAdminTenantId,
} from './tenant-context';

const API = '/api/v1';

export class StaffApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'StaffApiError';
  }
}

export type StaffMemberStatus = 'active' | 'invited' | 'suspended' | 'revoked';

export interface StaffMemberItem {
  id: string;
  displayName: string;
  email: string | null;
  role: string;
  status: StaffMemberStatus;
  facilityIds: string[];
}

export interface StaffRoleOption {
  code: string;
  name: string;
  assignable?: boolean | undefined;
}

export interface StaffFacilityOption {
  id: string;
  name: string;
  code: string;
}

export interface StaffOverviewResponse {
  members: StaffMemberItem[];
  roles: StaffRoleOption[];
  facilities: StaffFacilityOption[];
  canManage: boolean;
}

export interface InviteStaffPayload {
  displayName: string;
  email: string;
  password?: string | undefined;
  roleCode: string;
  facilityIds: string[];
}

export interface InviteStaffResult {
  membershipId: string;
  status: StaffMemberStatus;
  accountCreated: boolean;
  email: string;
}

export interface UpdateStaffPayload {
  displayName?: string | undefined;
  roleCode?: string | undefined;
  status?: Exclude<StaffMemberStatus, 'invited'> | undefined;
  facilityIds?: string[] | undefined;
}

async function getTenantId(): Promise<string> {
  try {
    return await resolveAdminTenantId();
  } catch (err) {
    if (err instanceof AdminTenantResolutionError) {
      throw new StaffApiError(err.status, err.message);
    }
    throw new StaffApiError(
      401,
      err instanceof Error ? err.message : 'Chưa chọn tổ chức quản lý.',
    );
  }
}

async function requestStaff<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    throw new StaffApiError(response.status, detail);
  }

  return payload as T;
}

export async function fetchStaffOverviewApi(): Promise<StaffOverviewResponse> {
  const [membersRes, rolesRes, facilitiesRes] = await Promise.all([
    requestStaff<{ data?: StaffMemberItem[]; canManage?: boolean }>(
      '/me/tenant-memberships/members',
    ),
    requestStaff<{ data?: StaffRoleOption[]; canManage?: boolean }>(
      '/me/tenant-memberships/roles',
    ),
    requestStaff<{ data?: StaffFacilityOption[] }>('/me/tenant-memberships/facilities'),
  ]);

  return {
    members: membersRes?.data ?? [],
    roles: rolesRes?.data ?? [],
    facilities: facilitiesRes?.data ?? [],
    canManage: membersRes?.canManage === true,
  };
}

export async function inviteStaffApi(
  payload: InviteStaffPayload,
): Promise<InviteStaffResult> {
  const res = await requestStaff<{ data: InviteStaffResult }>(
    '/me/tenant-memberships/invitations',
    {
      method: 'POST',
      body: JSON.stringify({
        displayName: payload.displayName.trim(),
        email: payload.email.trim().toLowerCase(),
        ...(payload.password ? { password: payload.password } : {}),
        roleCode: payload.roleCode,
        facilityIds: payload.facilityIds,
      }),
    },
  );
  return res.data;
}

export async function updateStaffApi(
  memberId: string,
  payload: UpdateStaffPayload,
): Promise<{ id: string; status: StaffMemberStatus }> {
  const body: UpdateStaffPayload = {
    ...(payload.displayName !== undefined
      ? { displayName: payload.displayName.trim() }
      : {}),
    ...(payload.roleCode !== undefined ? { roleCode: payload.roleCode } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.facilityIds !== undefined ? { facilityIds: payload.facilityIds } : {}),
  };

  const res = await requestStaff<{ data: { id: string; status: StaffMemberStatus } }>(
    `/me/tenant-memberships/members/${memberId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    },
  );
  return res.data;
}

export async function removeStaffApi(
  memberId: string,
): Promise<{ id: string; status: StaffMemberStatus }> {
  const res = await requestStaff<{ data: { id: string; status: StaffMemberStatus } }>(
    `/me/tenant-memberships/members/${memberId}`,
    {
      method: 'DELETE',
    },
  );
  return res.data;
}
