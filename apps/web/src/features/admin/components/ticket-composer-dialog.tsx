import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
  EvidenceUploadField,
  type EvidenceAttachmentValue,
} from '@/features/admin/components/evidence-upload-field';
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

function inferImageMimeType(
  dataUrl?: string,
): 'image/jpeg' | 'image/png' | 'image/webp' {
  if (dataUrl?.startsWith('data:image/jpeg')) return 'image/jpeg';
  if (dataUrl?.startsWith('data:image/webp')) return 'image/webp';
  return 'image/png';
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
  const [attachment, setAttachment] = React.useState<EvidenceAttachmentValue | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setRoomId(rooms[0]?.id ?? '');
      setCategory('Nước');
      setPriority('normal');
      setAssigneeId('');
      setTitle('');
      setDescription('');
      setAttachment(null);
      setError(null);
      setIsSubmitting(false);
    }
  }, [open, rooms]);

  const selectedRoom = React.useMemo(
    () => rooms.find((item) => item.id === roomId) ?? null,
    [rooms, roomId],
  );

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
      const created = await createTicketApi({
        roomId,
        category,
        priority,
        assigneeId: assigneeId || null,
        title: title.trim(),
        description: description.trim(),
        attachments: attachment
          ? [
              {
                mediaKind: 'image',
                evidenceCode: attachment.evidenceCode,
                fileName:
                  attachment.fileName ?? `${attachment.evidenceCode.toLowerCase()}.png`,
                mimeType: inferImageMimeType(attachment.previewUrl),
                dataUrl: attachment.previewUrl,
                byteSize: attachment.byteSize,
              },
            ]
          : undefined,
      });

      onCreated(created);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo yêu cầu sửa chữa.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Tạo yêu cầu sửa chữa</DialogTitle>
        <DialogDescription>
          Ghi nhận sự cố vận hành theo phòng và phân công xử lý.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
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

        <EvidenceUploadField
          id="ticket-attachment"
          label="Ảnh hiện trạng (tùy chọn)"
          accept="image/png,image/jpeg,image/webp"
          value={attachment}
          sampleCodePrefix="SC"
          sampleTitle={`Ảnh sự cố ${selectedRoom?.code ?? ''}`}
          onChange={setAttachment}
        />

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
          <Button type="submit" isDisabled={isSubmitting || rooms.length === 0}>
            {isSubmitting && <Spinner data-icon="inline-start" />}
            Tạo yêu cầu
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
