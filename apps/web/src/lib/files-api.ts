import {
  fetchWithSessionRefresh,
  getSavedTenantId,
} from '@/features/admin/lib/tenant-context';
import {
  compressImageForUpload,
  isImageFile,
} from '@/lib/image-compression';

export type FilePurpose =
  | 'avatar'
  | 'meter_evidence'
  | 'payment_evidence'
  | 'ledger_evidence'
  | 'ticket_cost_evidence'
  | 'ticket_attachment'
  | 'notice_attachment';

export interface UploadedFileResponse {
  id: string;
  purpose: FilePurpose;
  fileName: string;
  mimeType: string;
  mediaKind: 'image' | 'pdf' | 'video';
  byteSize: number;
  checksumSha256: string;
  url: string;
  expiresInSeconds: number;
}

export async function uploadFileApi(
  file: File | Blob,
  purpose: FilePurpose,
  options?: { fileName?: string | undefined; tenantId?: string | undefined },
): Promise<UploadedFileResponse> {
  const initialName =
    options?.fileName || (file instanceof File ? file.name : 'upload.bin');

  let uploadBlob: File | Blob = file;
  let uploadName = initialName;

  if (isImageFile(file, initialName)) {
    const compressed = await compressImageForUpload(file, purpose, initialName);
    uploadBlob = compressed.blob;
    uploadName = compressed.fileName;
  }

  const form = new FormData();
  form.append('purpose', purpose);
  form.append('file', uploadBlob, uploadName);

  const headers: Record<string, string> = {};
  if (purpose !== 'avatar') {
    const tenantId = options?.tenantId ?? getSavedTenantId();
    if (tenantId) {
      headers['X-Tenant-Id'] = tenantId;
    }
  }

  const res = await fetchWithSessionRefresh('/api/v1/me/files/upload', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: form,
  });

  const body = (await res.json().catch(() => null)) as
    | (UploadedFileResponse & { detail?: string; message?: string })
    | null;

  if (!res.ok || !body?.id) {
    throw new Error(
      body?.detail ||
        body?.message ||
        `Tải tệp lên thất bại (HTTP ${res.status}).`,
    );
  }

  return body;
}

export async function refreshFileUrlApi(
  fileId: string,
): Promise<{ id: string; url: string; expiresInSeconds: number }> {
  const res = await fetchWithSessionRefresh(
    `/api/v1/me/files/${encodeURIComponent(fileId)}/url`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  const body = (await res.json().catch(() => null)) as
    | { id: string; url: string; expiresInSeconds: number; detail?: string }
    | null;
  if (!res.ok || !body?.url) {
    throw new Error(body?.detail || `Không thể lấy đường dẫn tệp (HTTP ${res.status}).`);
  }
  return body;
}
