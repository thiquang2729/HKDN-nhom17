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
import { Textarea } from '@/components/ui/textarea';
import {
  EvidenceUploadField,
  type EvidenceAttachmentValue,
} from '@/features/admin/components/evidence-upload-field';
import {
  getActorDisplayName,
  useAdminSampleStore,
} from '@/features/admin/data/admin-sample-store';
import {
  SAMPLE_RESIDENT_DIRECTORY,
  SAMPLE_STAFF_ASSIGNEES,
  TICKET_CATEGORIES,
  type TicketCategory,
  type TicketPriority,
  type TicketSampleItem,
} from '@/features/admin/data/sample-portal-data';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';
import { cn } from '@/lib/utils';

interface TicketComposerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  onCreated: (ticket: TicketSampleItem) => void;
}

const PRIORITY_OPTIONS: readonly { value: TicketPriority; label: string }[] = [
  { value: 'low', label: 'Thấp' },
  { value: 'normal', label: 'Bình thường' },
  { value: 'high', label: 'Cao' },
  { value: 'urgent', label: 'Khẩn cấp' },
];

export function TicketComposerDialog({
  open,
  onOpenChange,
  role,
  onCreated,
}: TicketComposerDialogProps) {
  const { createTicket } = useAdminSampleStore();

  const [roomCode, setRoomCode] = React.useState(SAMPLE_RESIDENT_DIRECTORY[0]?.roomCode ?? 'P.101');
  const [category, setCategory] = React.useState<TicketCategory>('Nước');
  const [priority, setPriority] = React.useState<TicketPriority>('normal');
  const [assigneeId, setAssigneeId] = React.useState<string>('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [attachment, setAttachment] = React.useState<EvidenceAttachmentValue | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setRoomCode(SAMPLE_RESIDENT_DIRECTORY[0]?.roomCode ?? 'P.101');
      setCategory('Nước');
      setPriority('normal');
      setAssigneeId('');
      setTitle('');
      setDescription('');
      setAttachment(null);
      setError(null);
    }
  }, [open]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const result = createTicket({
      roomCode,
      category,
      priority,
      assigneeId: assigneeId || null,
      title,
      description,
      attachments: attachment
        ? [
            {
              id: `att-tkt-${Date.now()}`,
              evidenceCode: attachment.evidenceCode,
              fileName: attachment.fileName ?? `${attachment.evidenceCode.toLowerCase()}.jpg`,
              previewUrl: attachment.previewUrl,
              byteSize: attachment.byteSize,
            },
          ]
        : [],
      actorName: getActorDisplayName(role),
    });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    onCreated(result.data);
    onOpenChange(false);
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
              value={roomCode}
              onChange={(event) => setRoomCode(event.target.value)}
            >
              {SAMPLE_RESIDENT_DIRECTORY.map((item) => (
                <option key={item.id} value={item.roomCode}>
                  {item.roomCode} — {item.fullName}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field>
            <FieldLabel htmlFor="ticket-category">Danh mục</FieldLabel>
            <NativeSelect
              id="ticket-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as TicketCategory)}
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
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="ticket-assignee">Phân công xử lý (tùy chọn)</FieldLabel>
          <NativeSelect
            id="ticket-assignee"
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
          >
            <option value="">Chưa phân công (để ở mục Mới)</option>
            {SAMPLE_STAFF_ASSIGNEES.map((staff) => (
              <option key={staff.id} value={staff.id}>
                {staff.name} ({staff.roleLabel})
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
          sampleTitle={`Ảnh sự cố ${roomCode}`}
          onChange={setAttachment}
        />

        {error && <FieldError>{error}</FieldError>}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button type="submit">Tạo yêu cầu</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
