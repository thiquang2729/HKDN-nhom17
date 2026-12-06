import type { FileObject } from '@prisma/client';
import {
  getDefaultObjectStorage,
  storageForKey,
  type ObjectStorageAdapter,
} from '../../infrastructure/storage/r2-storage.js';
import { fail, type Tx } from '../../portal/context.js';
import type { FilePurpose } from './files.domain.js';

export { createFilesRouter } from './files.routes.js';
export {
  FILE_PURPOSES,
  PURPOSE_RULES,
  MAX_UPLOAD_BYTES,
  isFilePurpose,
  detectMimeFromMagicBytes,
  deriveMediaKind,
  extensionForMime,
  sanitizeOriginalFileName,
  validateAndPrepareUpload,
} from './files.domain.js';
export type { FilePurpose, FileMediaKind, ValidatedUploadBuffer } from './files.domain.js';

export interface AssertAvailableFileInput {
  fileId: string;
  tenantId: string | null;
  allowedPurposes: readonly FilePurpose[];
  uploadedById?: string | undefined;
}

export async function assertAvailableFile(
  tx: Tx,
  input: AssertAvailableFileInput,
): Promise<FileObject> {
  const file = await tx.fileObject.findUnique({ where: { id: input.fileId } });
  if (!file || file.status !== 'available') {
    return fail(400, 'Tệp đính kèm không tồn tại hoặc chưa sẵn sàng.');
  }
  if (input.tenantId !== null && file.tenantId !== input.tenantId) {
    return fail(403, 'Tệp đính kèm không thuộc cơ sở hiện tại.');
  }
  if (!(input.allowedPurposes as readonly string[]).includes(file.purpose)) {
    return fail(400, 'Tệp đính kèm không đúng mục đích sử dụng.');
  }
  if (input.uploadedById && file.uploadedById !== input.uploadedById) {
    return fail(403, 'Tệp đính kèm không thuộc quyền sở hữu của bạn.');
  }
  return file;
}

export async function signFileUrl(
  file: Pick<FileObject, 'objectKey' | 'status'> | null | undefined,
  storage: ObjectStorageAdapter = getDefaultObjectStorage(),
): Promise<string | null> {
  if (!file || file.status !== 'available' || !file.objectKey) {
    return null;
  }
  if(storage.provider==='local'&&!file.objectKey.startsWith('local/'))return null;
  return storageForKey(file.objectKey,storage).getPresignedGetUrl(file.objectKey);
}

export async function signFileUrlMap(
  files: ReadonlyArray<Pick<FileObject, 'id' | 'objectKey' | 'status'> | null | undefined>,
  storage: ObjectStorageAdapter = getDefaultObjectStorage(),
): Promise<Map<string, string>> {
  const unique = new Map<string, Pick<FileObject, 'id' | 'objectKey' | 'status'>>();
  for (const f of files) {
    if (f && f.status === 'available' && f.objectKey && !unique.has(f.id) && (storage.provider!=='local'||f.objectKey.startsWith('local/'))) {
      unique.set(f.id, f);
    }
  }
  const entries = await Promise.all(
    Array.from(unique.values()).map(async (f) => {
      const url = await storageForKey(f.objectKey,storage).getPresignedGetUrl(f.objectKey);
      return [f.id, url] as const;
    }),
  );
  return new Map(entries);
}
