import * as React from 'react';
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import type { FilePurpose } from '@/lib/files-api';
import {
  compressImageForUpload,
  isImageFile,
} from '@/lib/image-compression';

export interface EvidenceAttachmentValue {
  file?: File | Blob | undefined;
  fileId?: string | undefined;
  evidenceCode: string;
  fileName?: string | undefined;
  mimeType?: string | undefined;
  previewUrl?: string | undefined;
  byteSize?: number | undefined;
}

interface EvidenceUploadFieldProps {
  id: string;
  label: string;
  purpose?: FilePurpose | undefined;
  required?: boolean;
  hint?: string;
  minimalLabels?: boolean;
  accept?: string;
  variant?: 'compact' | 'preview-card' | undefined;
  allowSample?: boolean | undefined;
  value: EvidenceAttachmentValue | null;
  sampleCodePrefix?: string;
  sampleTitle?: string;
  onChange: (next: EvidenceAttachmentValue | null) => void;
}

const MAX_PDF_BYTES = 5 * 1024 * 1024;

async function buildSampleEvidenceBlob(title: string, code: string): Promise<Blob> {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 220;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f6f7f8';
      ctx.fillRect(0, 0, 420, 220);
      ctx.fillStyle = '#18364c';
      ctx.fillRect(20, 20, 380, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 14px sans-serif';
      ctx.fillText(title.slice(0, 42), 34, 43);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, 72, 380, 96);
      ctx.strokeStyle = '#cfd6da';
      ctx.strokeRect(20, 72, 380, 96);
      ctx.fillStyle = '#26343d';
      ctx.font = '700 18px monospace';
      ctx.fillText(code.slice(0, 28), 34, 110);
      ctx.fillStyle = '#55626b';
      ctx.font = '12px sans-serif';
      ctx.fillText('Chứng từ mẫu kiểm tra HKDN', 34, 140);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (blob) return blob;
    }
  }
  const pngBytes = Uint8Array.from(
    atob(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    ),
    (c) => c.charCodeAt(0),
  );
  return new Blob([pngBytes], { type: 'image/png' });
}

export function buildCodeFromFileName(fileName: string, prefix: string): string {
  const stem = fileName
    .replace(/\.[^/.]+$/, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  const suffix = String(Date.now()).slice(-4);
  return `${prefix}_${stem || 'FILE'}_${suffix}`;
}

function isPdfValue(value: EvidenceAttachmentValue): boolean {
  return Boolean(
    value.mimeType === 'application/pdf' ||
      value.fileName?.toLowerCase().endsWith('.pdf') ||
      value.previewUrl?.toLowerCase().includes('.pdf'),
  );
}

export function EvidenceUploadField({
  id,
  label,
  purpose,
  required = false,
  hint,
  minimalLabels = false,
  accept = 'image/*,application/pdf',
  variant = 'compact',
  allowSample = false,
  value,
  sampleCodePrefix = 'IMG',
  sampleTitle = 'Chứng từ đối soát HKDN',
  onChange,
}: EvidenceUploadFieldProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const ownedBlobUrlRef = React.useRef<string | null>(null);
  const pickSeqRef = React.useRef(0);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [isCompressing, setIsCompressing] = React.useState(false);

  const revokeOwnedBlobUrl = React.useCallback(() => {
    if (ownedBlobUrlRef.current) {
      URL.revokeObjectURL(ownedBlobUrlRef.current);
      ownedBlobUrlRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      revokeOwnedBlobUrl();
    };
  }, [revokeOwnedBlobUrl]);

  const acceptsPdf = accept.includes('application/pdf');
  const resolvedAccept = acceptsPdf ? 'image/*,application/pdf' : 'image/*';

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    const isImage = isImageFile(file);

    if (isPdf) {
      if (!acceptsPdf) {
        setFileError('Chỉ hỗ trợ tệp hình ảnh.');
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setFileError('Tệp PDF vượt quá giới hạn 5 MB cho chứng từ tải lên.');
        return;
      }

      setFileError(null);
      revokeOwnedBlobUrl();
      const previewUrl = URL.createObjectURL(file);
      ownedBlobUrlRef.current = previewUrl;
      const code = buildCodeFromFileName(file.name, sampleCodePrefix);

      onChange({
        file,
        evidenceCode: code,
        fileName: file.name,
        mimeType: 'application/pdf',
        byteSize: file.size,
        previewUrl,
      });
      return;
    }

    if (!isImage) {
      setFileError(
        acceptsPdf
          ? 'Chỉ hỗ trợ tệp ảnh hoặc tệp PDF.'
          : 'Chỉ hỗ trợ tệp hình ảnh.',
      );
      return;
    }

    const requestSeq = pickSeqRef.current + 1;
    pickSeqRef.current = requestSeq;
    setFileError(null);
    setIsCompressing(true);

    try {
      const compressed = await compressImageForUpload(
        file,
        purpose ?? 'payment_evidence',
        file.name,
      );
      if (pickSeqRef.current !== requestSeq) return;

      revokeOwnedBlobUrl();
      const previewUrl = URL.createObjectURL(compressed.blob);
      ownedBlobUrlRef.current = previewUrl;
      const code = buildCodeFromFileName(compressed.fileName, sampleCodePrefix);

      onChange({
        file: compressed.blob,
        evidenceCode: code,
        fileName: compressed.fileName,
        mimeType: compressed.mimeType,
        byteSize: compressed.byteSize,
        previewUrl,
      });
    } catch (err) {
      if (pickSeqRef.current !== requestSeq) return;
      setFileError(
        err instanceof Error
          ? err.message
          : 'Không thể xử lý nén ảnh. Vui lòng thử ảnh khác.',
      );
    } finally {
      if (pickSeqRef.current === requestSeq) {
        setIsCompressing(false);
      }
    }
  };

  const handleUseSampleAttachment = async () => {
    setFileError(null);
    const code = `${sampleCodePrefix}_MAU_${String(Date.now()).slice(-4)}`;
    const blob = await buildSampleEvidenceBlob(sampleTitle, code);
    revokeOwnedBlobUrl();
    const previewUrl = URL.createObjectURL(blob);
    ownedBlobUrlRef.current = previewUrl;

    onChange({
      file: blob,
      evidenceCode: code,
      fileName: `${code.toLowerCase()}.png`,
      mimeType: 'image/png',
      byteSize: blob.size,
      previewUrl,
    });
  };

  const handleClear = () => {
    pickSeqRef.current += 1;
    setIsCompressing(false);
    setFileError(null);
    revokeOwnedBlobUrl();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onChange(null);
  };

  return (
    <Field data-invalid={fileError ? true : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>
          <span>{label}</span>
          {required ? (
            <span className="text-[var(--status-overdue)]" aria-hidden="true">
              *
            </span>
          ) : !minimalLabels ? (
            <span className="text-xs font-normal text-muted-foreground">(tùy chọn)</span>
          ) : null}
        </FieldLabel>
        {variant === 'preview-card' ? (
          <div className="flex items-center gap-3 text-xs">
            {allowSample && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => void handleUseSampleAttachment()}
                className="text-primary"
              >
                Dùng ảnh mẫu thử
              </Button>
            )}
            {(!minimalLabels || value) && (
              <span className="font-medium text-muted-foreground">
                {value ? '1 tệp đính kèm' : 'Chưa đính kèm'}
              </span>
            )}
          </div>
        ) : (
          allowSample && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void handleUseSampleAttachment()}
              className="text-primary"
            >
              Dùng ảnh mẫu thử
            </Button>
          )
        )}
      </div>

      <input
        ref={fileInputRef}
        id={id}
        type="file"
        accept={resolvedAccept}
        aria-invalid={fileError ? true : undefined}
        onChange={(event) => void handleFileSelected(event)}
        className="sr-only"
      />

      {!value ? (
        <div
          className={
            variant === 'preview-card'
              ? 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-input bg-muted/30 px-4 py-3.5'
              : 'flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-input bg-card px-3 py-2.5'
          }
        >
          <div className="flex min-w-0 items-center gap-2.5 text-xs text-muted-foreground">
            <Paperclip aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">
              {isCompressing
                ? 'Đang nén ảnh trước khi đính kèm…'
                : minimalLabels
                  ? (acceptsPdf ? 'Chưa chọn tệp' : 'Chưa chọn ảnh')
                  : acceptsPdf
                    ? 'Chưa chọn tệp (ảnh tự động nén hoặc PDF ≤ 5 MB)'
                    : 'Chưa chọn ảnh (tự động nén trước khi tải lên)'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={isCompressing}
            onClick={() => fileInputRef.current?.click()}
          >
            {isCompressing ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <Upload data-icon="inline-start" aria-hidden="true" />
            )}
            {isCompressing ? 'Đang nén…' : 'Chọn tệp từ máy'}
          </Button>
        </div>
      ) : variant === 'preview-card' ? (
        <div className="flex flex-col gap-3.5 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center">
          {value.previewUrl && !isPdfValue(value) ? (
            <div className="h-24 w-full shrink-0 overflow-hidden rounded-md border border-border bg-card sm:w-32">
              <img
                src={value.previewUrl}
                alt={value.fileName ?? value.evidenceCode}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-24 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-border bg-card text-muted-foreground sm:w-32">
              {isPdfValue(value) ? (
                <>
                  <FileText aria-hidden="true" className="size-6 text-primary" />
                  <span className="text-[11px] font-medium">PDF</span>
                </>
              ) : (
                <ImageIcon aria-hidden="true" className="size-6" />
              )}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="truncate text-sm font-medium text-foreground">
                {value.fileName ?? value.evidenceCode}
              </span>
              {typeof value.byteSize === 'number' && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  ({Math.max(1, Math.round(value.byteSize / 1024))} KB)
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--status-occupied)]">
              <CheckCircle2 aria-hidden="true" className="size-3.5 shrink-0" />
              <span>
                {value.file
                  ? `Sẵn sàng tải lên khi xác nhận · Mã ${value.evidenceCode}`
                  : `Đã đính kèm chứng từ · Mã ${value.evidenceCode}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="xs"
                isDisabled={isCompressing}
                onClick={() => fileInputRef.current?.click()}
              >
                {isCompressing ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Upload data-icon="inline-start" aria-hidden="true" />
                )}
                {isCompressing ? 'Đang nén…' : 'Thay tệp khác'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleClear}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 data-icon="inline-start" aria-hidden="true" />
                Gỡ tệp
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-md border border-input bg-card p-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {value.previewUrl && !isPdfValue(value) ? (
              <img
                src={value.previewUrl}
                alt={value.fileName ?? value.evidenceCode}
                className="h-11 w-16 shrink-0 rounded border border-border object-cover"
              />
            ) : (
              <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded border border-border bg-secondary text-muted-foreground">
                {isPdfValue(value) ? (
                  <FileText aria-hidden="true" className="size-4 text-primary" />
                ) : (
                  <ImageIcon aria-hidden="true" className="size-4" />
                )}
              </div>
            )}
            <div className="min-w-0 space-y-0.5 text-xs">
              <div className="truncate font-mono font-medium text-foreground">
                {value.evidenceCode}
              </div>
              <div className="truncate text-muted-foreground">
                {value.fileName ?? 'Tệp đính kèm'}
                {typeof value.byteSize === 'number'
                  ? ` · ${Math.max(1, Math.round(value.byteSize / 1024))} KB`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              isDisabled={isCompressing}
              onClick={() => fileInputRef.current?.click()}
            >
              {isCompressing ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Đang nén…
                </>
              ) : (
                'Đổi tệp'
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Xóa tệp đính kèm"
              onClick={handleClear}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      )}

      {hint && <FieldDescription>{hint}</FieldDescription>}
      {fileError && <FieldError>{fileError}</FieldError>}
    </Field>
  );
}
