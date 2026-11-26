import { describe, expect, it } from 'vitest';
import {
  detectMimeFromMagicBytes,
  validateAndPrepareUpload,
} from './files.domain.js';

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PDF_HEADER = Buffer.from('%PDF-1.7\n1 0 obj\n', 'ascii');
const MP4_HEADER = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
]);

describe('files.domain', () => {
  it('detects MIME from magic bytes instead of trusting extension', () => {
    expect(detectMimeFromMagicBytes(PNG_HEADER)).toBe('image/png');
    expect(detectMimeFromMagicBytes(JPEG_HEADER)).toBe('image/jpeg');
    expect(detectMimeFromMagicBytes(PDF_HEADER)).toBe('application/pdf');
    expect(detectMimeFromMagicBytes(MP4_HEADER)).toBe('video/mp4');
    expect(detectMimeFromMagicBytes(Buffer.from('<html>not an image</html>'))).toBeNull();
  });

  it('prepares valid upload with SHA-256 and tenant-scoped objectKey', () => {
    const res = validateAndPrepareUpload({
      purpose: 'meter_evidence',
      buffer: PNG_HEADER,
      originalName: 'cong-to-101.png',
      tenantId: 'tenant-1',
      now: new Date('2026-11-26T00:00:00Z'),
    });
    expect(res.mimeType).toBe('image/png');
    expect(res.mediaKind).toBe('image');
    expect(res.byteSize).toBe(PNG_HEADER.length);
    expect(res.checksumSha256).toHaveLength(64);
    expect(res.objectKey).toMatch(/^hkdn\/tenant-1\/meter_evidence\/2026\/11\/.+\.png$/);
  });

  it('rejects PDF when purpose only allows images (meter_evidence)', () => {
    expect(() =>
      validateAndPrepareUpload({
        purpose: 'meter_evidence',
        buffer: PDF_HEADER,
        originalName: 'fake.png',
        tenantId: 'tenant-1',
      }),
    ).toThrow(/không hợp lệ|không được hỗ trợ/i);
  });

  it('allows PDF for payment_evidence and video for ticket_attachment', () => {
    const pdf = validateAndPrepareUpload({
      purpose: 'payment_evidence',
      buffer: PDF_HEADER,
      originalName: 'bien-lai.pdf',
      tenantId: 'tenant-1',
    });
    expect(pdf.mediaKind).toBe('pdf');

    const video = validateAndPrepareUpload({
      purpose: 'ticket_attachment',
      buffer: MP4_HEADER,
      originalName: 'su-co.mp4',
      tenantId: 'tenant-1',
    });
    expect(video.mediaKind).toBe('video');
  });
});
