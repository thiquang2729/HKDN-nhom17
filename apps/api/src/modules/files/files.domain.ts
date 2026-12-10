import { createHash, randomUUID } from 'node:crypto';
import { fail } from '../../portal/context.js';

export const FILE_PURPOSES = [
  'avatar',
  'meter_evidence',
  'payment_evidence',
  'ledger_evidence',
  'ticket_cost_evidence',
  'ticket_attachment',
  'notice_attachment',
  'residency_export',
] as const;

export type FilePurpose = (typeof FILE_PURPOSES)[number];
export type FileMediaKind = 'image' | 'pdf' | 'video' | 'spreadsheet';

export interface PurposeRule {
  allowedMimes: ReadonlySet<string>;
  maxBytes: number;
  requiresTenant: boolean;
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const IMAGE_AND_PDF_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const TICKET_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const SPREADSHEET_MIMES = new Set([XLSX_MIME]);

export const PURPOSE_RULES: Record<FilePurpose, PurposeRule> = {
  avatar: {
    allowedMimes: IMAGE_MIMES,
    maxBytes: 2 * 1024 * 1024,
    requiresTenant: false,
  },
  meter_evidence: {
    allowedMimes: IMAGE_MIMES,
    maxBytes: 5 * 1024 * 1024,
    requiresTenant: true,
  },
  payment_evidence: {
    allowedMimes: IMAGE_AND_PDF_MIMES,
    maxBytes: 5 * 1024 * 1024,
    requiresTenant: true,
  },
  ledger_evidence: {
    allowedMimes: IMAGE_AND_PDF_MIMES,
    maxBytes: 5 * 1024 * 1024,
    requiresTenant: true,
  },
  ticket_cost_evidence: {
    allowedMimes: IMAGE_AND_PDF_MIMES,
    maxBytes: 5 * 1024 * 1024,
    requiresTenant: true,
  },
  ticket_attachment: {
    allowedMimes: TICKET_MEDIA_MIMES,
    maxBytes: 15 * 1024 * 1024,
    requiresTenant: true,
  },
  notice_attachment: {
    allowedMimes: IMAGE_AND_PDF_MIMES,
    maxBytes: 5 * 1024 * 1024,
    requiresTenant: true,
  },
  residency_export: {
    allowedMimes: SPREADSHEET_MIMES,
    maxBytes: 10 * 1024 * 1024,
    requiresTenant: true,
  },
};

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function isFilePurpose(value: string): value is FilePurpose {
  return (FILE_PURPOSES as readonly string[]).includes(value);
}

/**
 * Inspect magic bytes directly from raw buffer instead of trusting client MIME headers.
 */
export function detectMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 4) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // PDF: %PDF-
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  // MP4 / ISO BMFF: ....ftyp
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return 'video/mp4';
  }
  // WebM / Matroska EBML: 1A 45 DF A3
  if (
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return 'video/webm';
  }
  // XLSX / OpenXML ZIP container: PK\x03\x04
  if (
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  ) {
    return XLSX_MIME;
  }

  return null;
}

export function deriveMediaKind(mimeType: string): FileMediaKind {
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType === XLSX_MIME) return 'spreadsheet';
  return 'image';
}

export function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    case 'video/mp4':
      return 'mp4';
    case 'video/webm':
      return 'webm';
    case XLSX_MIME:
      return 'xlsx';
    default:
      return 'bin';
  }
}

export function sanitizeOriginalFileName(rawName: string | undefined, mimeType: string): string {
  const cleaned = (rawName || '')
    .replace(/[/\\]+/g, '_')
    .replace(/[\r\n\t\0]/g, '')
    .trim()
    .slice(0, 200);
  if (cleaned) return cleaned;
  return `upload.${extensionForMime(mimeType)}`;
}

export interface ValidatedUploadBuffer {
  mimeType: string;
  mediaKind: FileMediaKind;
  byteSize: number;
  checksumSha256: string;
  fileName: string;
  objectKey: string;
}

export function validateAndPrepareUpload(params: {
  purpose: string;
  buffer: Buffer;
  originalName?: string | undefined;
  tenantId: string | null;
  now?: Date | undefined;
}): ValidatedUploadBuffer {
  if (!isFilePurpose(params.purpose)) {
    return fail(400, 'Mục đích tải tệp (purpose) không hợp lệ.');
  }
  const rule = PURPOSE_RULES[params.purpose];
  if (rule.requiresTenant && !params.tenantId) {
    return fail(400, 'Thiếu thông tin cơ sở (X-Tenant-Id) cho tệp nghiệp vụ.');
  }

  const byteSize = params.buffer.length;
  if (byteSize === 0) {
    return fail(400, 'Tệp tải lên đang rỗng.');
  }
  if (byteSize > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / (1024 * 1024));
    return fail(400, `Tệp vượt quá giới hạn tối đa ${maxMb} MB.`);
  }

  const detectedMime = detectMimeFromMagicBytes(params.buffer);
  if (!detectedMime || !rule.allowedMimes.has(detectedMime)) {
    return fail(
      400,
      'Định dạng tệp thực tế không hợp lệ hoặc không được hỗ trợ cho mục đích này.',
    );
  }

  const checksumSha256 = createHash('sha256').update(params.buffer).digest('hex');
  const mediaKind = deriveMediaKind(detectedMime);
  const fileName = sanitizeOriginalFileName(params.originalName, detectedMime);

  const now = params.now ?? new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const scope = params.tenantId ?? 'global';
  const ext = extensionForMime(detectedMime);
  const objectKey = `hkdn/${scope}/${params.purpose}/${yyyy}/${mm}/${randomUUID()}.${ext}`;

  return {
    mimeType: detectedMime,
    mediaKind,
    byteSize,
    checksumSha256,
    fileName,
    objectKey,
  };
}
