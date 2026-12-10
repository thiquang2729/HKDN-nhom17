import * as React from 'react';
import { Film, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { buildCodeFromFileName } from '@/features/admin/components/evidence-upload-field';
import { uploadFileApi } from '@/lib/files-api';
import {
  compressImageForUpload,
  isImageFile,
} from '@/lib/image-compression';
import {
  TICKET_CATEGORIES,
  type TicketCategory,
  type TicketPriority,
} from '@/features/admin/data/sample-portal-data';
import {
  createTicketApi,
  type AdminTicketAssignee,
  type AdminTicketItem,
  type AdminTicketRoomOption,
  type TicketAttachmentUploadPayload,
} from '@/features/admin/lib/tickets-api';
import { cn } from '@/lib/utils';

interface TicketComposerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rooms: AdminTicketRoomOption[];
  assignees: AdminTicketAssignee[];
  onCreated: (ticket: AdminTicketItem) => void;
}

const PRIORITY_OPTIONS: readonly { value: TicketPriority; label: string }[] = [
  { value: 'low', label: 'Thấp' },
  { value: 'normal', label: 'Bình thường' },
  { value: 'high', label: 'Cao' },
  { value: 'urgent', label: 'Khẩn cấp' },
];

const MAX_IMAGES = 5;
const MAX_VIDEOS = 1;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_DURATION_SECONDS = 30;

const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const dur = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(dur) || dur <= 0) {
        reject(new Error(`Không xác định được thời lượng video "${file.name}".`));
        return;
      }
      resolve(Math.max(1, Math.ceil(dur)));
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Không đọc được metadata video "${file.name}".`));
    };
    video.src = url;
  });
}

interface PendingTicketAttachment {
  file: File | Blob;
  mediaKind: 'image' | 'video';
  evidenceCode: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm';
  byteSize: number;
  durationSeconds: number | null;
}

export function TicketComposerDialog({
  open,
  onOpenChange,
  rooms,
  assignees,
  onCreated,
}: TicketComposerDialogProps) {
  const [roomId, setRoomId] = React.useState('');
  const [category, setCategory] = React.useState<TicketCategory>('Nước');
  const [priority, setPriority] = React.useState<TicketPriority>('normal');
  const [assigneeId, setAssigneeId] = React.useState<string>('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [attachments, setAttachments] = React.useState<PendingTicketAttachment[]>([]);
  const [mediaError, setMediaError] = React.useState<string | null>(null);
  const [isCompressingMedia, setIsCompressingMedia] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setRoomId(rooms[0]?.id ?? '');
      setCategory('Nước');
      setPriority('normal');
      setAssigneeId('');
      setTitle('');
      setDescription('');
      setAttachments([]);
      setMediaError(null);
      setIsCompressingMedia(false);
      setError(null);
      setIsSubmitting(false);
    }
  }, [open, rooms]);

  const handleSelectFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setMediaError(null);
    setIsCompressingMedia(true);
    let nextImages = attachments.filter((a) => a.mediaKind === 'image').length;
    let nextVideos = attachments.filter((a) => a.mediaKind === 'video').length;

    const prepared: PendingTicketAttachment[] = [];
    try {
      for (const file of files) {
        const isVideo = ALLOWED_VIDEO_MIMES.has(file.type);
        const isImage = !isVideo && isImageFile(file);
        if (!isImage && !isVideo) {
          setMediaError(
            `Tệp "${file.name}" không được hỗ trợ. Chỉ nhận ảnh hoặc video MP4/WebM.`,
          );
          return;
        }

        if (isImage) {
          nextImages += 1;
          if (nextImages > MAX_IMAGES) {
            setMediaError(`Tối đa ${MAX_IMAGES} ảnh đính kèm cho mỗi yêu cầu sửa chữa.`);
            return;
          }
          const compressed = await compressImageForUpload(
            file,
            'ticket_attachment',
            file.name,
          );
          prepared.push({
            file: compressed.blob,
            mediaKind: 'image',
            evidenceCode: buildCodeFromFileName(compressed.fileName, 'SC'),
            fileName: compressed.fileName,
            mimeType: compressed.mimeType,
            byteSize: compressed.byteSize,
            durationSeconds: null,
          });
        } else {
          nextVideos += 1;
          if (nextVideos > MAX_VIDEOS) {
            setMediaError(`Tối đa ${MAX_VIDEOS} video đính kèm cho mỗi yêu cầu sửa chữa.`);
            return;
          }
          if (file.size > MAX_VIDEO_BYTES) {
            setMediaError(`Video "${file.name}" vượt quá giới hạn 15 MB.`);
            return;
          }
          const durationSeconds = await readVideoDurationSeconds(file);
          if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
            setMediaError(
              `Video "${file.name}" dài ${durationSeconds} giây (tối đa ${MAX_VIDEO_DURATION_SECONDS} giây).`,
            );
            return;
          }
          prepared.push({
            file,
            mediaKind: 'video',
            evidenceCode: buildCodeFromFileName(file.name, 'SCV'),
            fileName: file.name,
            mimeType: file.type as 'video/mp4' | 'video/webm',
            byteSize: file.size,
            durationSeconds,
          });
        }
      }

      setAttachments((prev) => [...prev, ...prepared]);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Không đọc được tệp hiện trạng.');
    } finally {
      setIsCompressingMedia(false);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!roomId) {
      setError('Vui lòng chọn phòng gặp sự cố.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Tiêu đề sự cố cần ít nhất 3 ký tự.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Mô tả chi tiết cần ít nhất 5 ký tự.');
      return;
    }

    setIsSubmitting(true);
    try {
      const uploadedAttachments: TicketAttachmentUploadPayload[] = await Promise.all(
        attachments.map(async (item) => {
          const uploaded = await uploadFileApi(item.file, 'ticket_attachment', {
            fileName: item.fileName,
          });
          return {
            fileId: uploaded.id,
            mediaKind: item.mediaKind,
            evidenceCode: item.evidenceCode,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType as TicketAttachmentUploadPayload['mimeType'],
            byteSize: uploaded.byteSize,
            durationSeconds: item.durationSeconds,
          };
        }),
      );

      const created = await createTicketApi({
        roomId,
        category,
        priority,
        assigneeId: assigneeId || null,
        title: title.trim(),
        description: description.trim(),
        attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
      });

      onCreated(created);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo yêu cầu sửa chữa.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const imageCount = attachments.filter((a) => a.mediaKind === 'image').length;
  const videoCount = attachments.filter((a) => a.mediaKind === 'video').length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Tạo yêu cầu sửa chữa</DialogTitle>
        <DialogDescription>
          Ghi nhận sự cố vận hành theo phòng và phân công xử lý.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="ticket-room">Phòng</FieldLabel>
            <NativeSelect
              id="ticket-room"
              value={roomId}
              onChange={(event) => setRoomId(event.target.value)}
              disabled={isSubmitting || rooms.length === 0}
            >
              {rooms.length === 0 ? (
                <option value="">Chưa có phòng trong cơ sở</option>
              ) : (
                rooms.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.residentName ?? 'Phòng trống'}
                  </option>
                ))
              )}
            </NativeSelect>
          </Field>

          <Field>
            <FieldLabel htmlFor="ticket-category">Danh mục</FieldLabel>
            <NativeSelect
              id="ticket-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as TicketCategory)}
              disabled={isSubmitting}
            >
              {TICKET_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        <Field>
          <FieldLabel>Mức độ ưu tiên</FieldLabel>
          <div
            role="group"
            aria-label="Chọn mức độ ưu tiên"
            className="grid grid-cols-4 rounded-md border border-border bg-muted/60 p-0.5"
          >
            {PRIORITY_OPTIONS.map((option) => {
              const selected = priority === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={isSubmitting}
                  aria-pressed={selected}
                  onClick={() => setPriority(option.value)}
                  className={cn(
                    'rounded-[5px] px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected
                      ? option.value === 'urgent'
                        ? 'bg-card text-[var(--status-overdue)] shadow-xs'
                        : 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </Field>

        <Field>
          <FieldLabel htmlFor="ticket-title">Tiêu đề sự cố</FieldLabel>
          <Input
            id="ticket-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ví dụ: Rò nước dưới bồn rửa phòng tắm"
            disabled={isSubmitting}
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="ticket-description">Mô tả chi tiết</FieldLabel>
          <Textarea
            id="ticket-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Mô tả vị trí, tình trạng hư hỏng và thời điểm phát hiện..."
            disabled={isSubmitting}
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="ticket-assignee">Phân công xử lý (tùy chọn)</FieldLabel>
          <NativeSelect
            id="ticket-assignee"
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
            disabled={isSubmitting}
          >
            <option value="">Chưa phân công (để ở mục Mới)</option>
            {assignees.map((staff) => (
              <option key={staff.id} value={staff.id}>
                {staff.displayName} ({staff.role === 'admin' ? 'Admin' : 'Manager'})
              </option>
            ))}
          </NativeSelect>
        </Field>

        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel>
              Ảnh / video hiện trạng ({imageCount}/{MAX_IMAGES} ảnh, {videoCount}/{MAX_VIDEOS} video)
            </FieldLabel>
            <Button
              type="button"
              variant="outline"
              size="xs"
              isDisabled={
                isSubmitting ||
                isCompressingMedia ||
                (imageCount >= MAX_IMAGES && videoCount >= MAX_VIDEOS)
              }
              onClick={() => fileInputRef.current?.click()}
            >
              {isCompressingMedia ? (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              ) : (
                <Upload data-icon="inline-start" aria-hidden="true" />
              )}
              {isCompressingMedia ? 'Đang nén ảnh…' : 'Chọn tệp'}
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/webm"
            className="hidden"
            onChange={(event) => void handleSelectFiles(event)}
          />
          <FieldDescription>
            Hỗ trợ tối đa 5 ảnh (mọi kích thước, tự động nén trước khi tải lên) và 1 video ngắn ≤ 30 giây (≤ 15 MB).
          </FieldDescription>

          {attachments.length > 0 && (
            <ul className="mt-2 divide-y divide-border rounded-md border border-border">
              {attachments.map((att, idx) => (
                <li
                  key={`${att.evidenceCode}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {att.mediaKind === 'video' ? (
                      <Film className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    ) : (
                      <ImageIcon
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate font-medium text-foreground">{att.fileName}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {att.byteSize ? formatBytes(att.byteSize) : ''}
                      {att.durationSeconds ? ` · ${att.durationSeconds}s` : ''}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Xóa tệp ${att.fileName}`}
                    onClick={() => removeAttachment(idx)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {mediaError && <FieldError>{mediaError}</FieldError>}
        </Field>

        {error && <FieldError>{error}</FieldError>}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            isDisabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            isDisabled={isSubmitting || isCompressingMedia || rooms.length === 0}
          >
            {isSubmitting && <Spinner data-icon="inline-start" />}
            Tạo yêu cầu
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
