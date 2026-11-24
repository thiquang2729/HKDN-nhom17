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

export interface EvidenceAttachmentValue {
  evidenceCode: string;
  fileName?: string | undefined;
  previewUrl?: string | undefined;
  byteSize?: number | undefined;
}

interface EvidenceUploadFieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  accept?: string;
  variant?: 'compact' | 'preview-card' | undefined;
  value: EvidenceAttachmentValue | null;
  sampleCodePrefix?: string;
  sampleTitle?: string;
  onChange: (next: EvidenceAttachmentValue | null) => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;

function buildSampleEvidencePng(title: string, code: string): string {
  const fallback1x1 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  if (typeof document === 'undefined') return fallback1x1;
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');
  if (!ctx) return fallback1x1;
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
  ctx.fillText('Ảnh đồng hồ mẫu phục vụ kiểm tra HKDN', 34, 140);
  return canvas.toDataURL('image/png');
}

function buildSampleEvidenceSvg(title: string, code: string): string {
  const safeTitle = title.replace(/[<>&'"]/g, '');
  const safeCode = code.replace(/[<>&'"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220" viewBox="0 0 420 220">
    <rect width="420" height="220" rx="8" fill="#f6f7f8" stroke="#cfd6da" stroke-width="2"/>
    <rect x="20" y="20" width="380" height="36" rx="4" fill="#18364c"/>
    <text x="34" y="43" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="600">${safeTitle}</text>
    <rect x="20" y="72" width="380" height="92" rx="4" fill="#ffffff" stroke="#e4e8ea"/>
    <text x="34" y="104" fill="#26343d" font-family="monospace" font-size="18" font-weight="700">${safeCode}</text>
    <text x="34" y="132" fill="#55626b" font-family="sans-serif" font-size="12">Ảnh/chứng từ minh họa cho kiểm tra giao diện HKDN</text>
    <text x="20" y="194" fill="#55626b" font-family="sans-serif" font-size="11">Upload qua /api/v1/files sẽ thay thế khi kết nối backend</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildCodeFromFileName(fileName: string, prefix: string): string {
  const stem = fileName
    .replace(/\.[^/.]+$/, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  const suffix = String(Date.now()).slice(-4);
  return `${prefix}_${stem || 'FILE'}_${suffix}`;
}

export function EvidenceUploadField({
  id,
  label,
  required = false,
  hint,
  accept = 'image/png,image/jpeg,image/webp,application/pdf',
  variant = 'compact',
  value,
  sampleCodePrefix = 'IMG',
  sampleTitle = 'Chứng từ đối soát HKDN',
  onChange,
}: EvidenceUploadFieldProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setFileError('Tệp vượt quá giới hạn 5 MB cho chứng từ tải lên.');
      event.target.value = '';
      return;
    }

    const allowed =
      file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!allowed) {
      setFileError('Chỉ hỗ trợ ảnh (PNG, JPG, WebP) hoặc tệp PDF.');
      event.target.value = '';
      return;
    }

    setFileError(null);
    const code = buildCodeFromFileName(file.name, sampleCodePrefix);

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        onChange({
          evidenceCode: code,
          fileName: file.name,
          byteSize: file.size,
          previewUrl: typeof reader.result === 'string' ? reader.result : undefined,
        });
      };
      reader.readAsDataURL(file);
    } else {
      onChange({
        evidenceCode: code,
        fileName: file.name,
        byteSize: file.size,
        previewUrl: undefined,
      });
    }
  };

  const handleUseSampleAttachment = () => {
    setFileError(null);
    const code = `${sampleCodePrefix}_MAU_${String(Date.now()).slice(-4)}`;
    const isImageOnly = !accept.includes('pdf');
    onChange({
      evidenceCode: code,
      fileName: `${code.toLowerCase()}.${isImageOnly ? 'png' : 'svg'}`,
      byteSize: 48_200,
      previewUrl: isImageOnly
        ? buildSampleEvidencePng(sampleTitle, code)
        : buildSampleEvidenceSvg(sampleTitle, code),
    });
  };

  const handleClear = () => {
    setFileError(null);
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
          ) : (
            <span className="text-xs font-normal text-muted-foreground">(tùy chọn)</span>
          )}
        </FieldLabel>
        {variant === 'preview-card' ? (
          <div className="flex items-center gap-3 text-xs">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleUseSampleAttachment}
              className="text-primary"
            >
              Dùng ảnh mẫu thử
            </Button>
            <span className="font-medium text-muted-foreground">
              {value ? '1 tệp đính kèm' : 'Chưa đính kèm'}
            </span>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleUseSampleAttachment}
            className="text-primary"
          >
            Dùng ảnh mẫu thử
          </Button>
        )}
      </div>

      <input
        ref={fileInputRef}
        id={id}
        type="file"
        accept={accept}
        aria-invalid={fileError ? true : undefined}
        onChange={handleFileSelected}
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
              Chưa chọn tệp (hỗ trợ PNG, JPG, WebP hoặc PDF · tối đa 5 MB)
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload data-icon="inline-start" aria-hidden="true" />
            Chọn tệp từ máy
          </Button>
        </div>
      ) : variant === 'preview-card' ? (
        <div className="flex flex-col gap-3.5 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center">
          {value.previewUrl ? (
            <div className="h-24 w-full shrink-0 overflow-hidden rounded-md border border-border bg-card sm:w-32">
              <img
                src={value.previewUrl}
                alt={value.fileName ?? value.evidenceCode}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground sm:w-32">
              {value.fileName?.endsWith('.pdf') ? (
                <FileText aria-hidden="true" className="size-6" />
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
              <span>Đã đính kèm chứng từ đối soát · Mã {value.evidenceCode}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload data-icon="inline-start" aria-hidden="true" />
                Thay ảnh khác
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
              <span className="text-xs text-muted-foreground">
                Hỗ trợ PNG, JPG, WebP, PDF tối đa 5 MB
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-md border border-input bg-card p-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {value.previewUrl ? (
              <img
                src={value.previewUrl}
                alt={value.fileName ?? value.evidenceCode}
                className="h-11 w-16 shrink-0 rounded border border-border object-cover"
              />
            ) : (
              <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded border border-border bg-secondary text-muted-foreground">
                {value.fileName?.endsWith('.pdf') ? (
                  <FileText aria-hidden="true" className="size-4" />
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
              onClick={() => fileInputRef.current?.click()}
            >
              Đổi tệp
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
