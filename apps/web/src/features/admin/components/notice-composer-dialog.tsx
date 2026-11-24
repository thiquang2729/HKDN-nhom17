import * as React from 'react';
import { Check, Save, Search, Send } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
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
  type NoticeAttachmentItem,
  type NoticeAudience,
  type NoticeImportance,
  type NoticeSampleItem,
} from '@/features/admin/data/sample-portal-data';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';
import { cn } from '@/lib/utils';

interface NoticeComposerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  editingNotice: NoticeSampleItem | null;
  onSaved: (notice: NoticeSampleItem, message: string) => void;
}

export function NoticeComposerDialog({
  open,
  onOpenChange,
  role,
  editingNotice,
  onSaved,
}: NoticeComposerDialogProps) {
  const { createNotice, reviseNotice } = useAdminSampleStore();

  const isEditing = editingNotice !== null;
  const isRevisingPublished = editingNotice?.status === 'published';

  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [importance, setImportance] = React.useState<NoticeImportance>('normal');
  const [audience, setAudience] = React.useState<NoticeAudience>('all_residents');
  const [selectedResidentIds, setSelectedResidentIds] = React.useState<string[]>([]);
  const [residentSearch, setResidentSearch] = React.useState('');
  const [attachment, setAttachment] = React.useState<EvidenceAttachmentValue | null>(null);
  const [changeNote, setChangeNote] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setResidentSearch('');
    setChangeNote('');

    if (editingNotice) {
      setTitle(editingNotice.title);
      setBody(editingNotice.body);
      setImportance(editingNotice.importance);
      setAudience(editingNotice.audience);
      setSelectedResidentIds(
        editingNotice.audience === 'selected_residents' ? [...editingNotice.recipientIds] : [],
      );
      const firstAttachment = editingNotice.attachments[0];
      setAttachment(
        firstAttachment
          ? {
              evidenceCode: firstAttachment.evidenceCode,
              fileName: firstAttachment.fileName,
              previewUrl: firstAttachment.previewUrl,
              byteSize: firstAttachment.byteSize,
            }
          : null,
      );
    } else {
      setTitle('');
      setBody('');
      setImportance('normal');
      setAudience('all_residents');
      setSelectedResidentIds([]);
      setAttachment(null);
    }
  }, [open, editingNotice]);

  const filteredResidents = React.useMemo(() => {
    const query = residentSearch.trim().toLowerCase();
    if (!query) return SAMPLE_RESIDENT_DIRECTORY;
    return SAMPLE_RESIDENT_DIRECTORY.filter(
      (item) =>
        item.roomCode.toLowerCase().includes(query) ||
        item.fullName.toLowerCase().includes(query) ||
        item.floorName.toLowerCase().includes(query),
    );
  }, [residentSearch]);

  const toggleResident = (residentId: string) => {
    setSelectedResidentIds((prev) =>
      prev.includes(residentId)
        ? prev.filter((id) => id !== residentId)
        : [...prev, residentId],
    );
  };

  const buildAttachments = (): NoticeAttachmentItem[] => {
    if (!attachment) return [];
    return [
      {
        id: editingNotice?.attachments[0]?.id ?? `att-${Date.now()}`,
        evidenceCode: attachment.evidenceCode,
        fileName: attachment.fileName ?? `${attachment.evidenceCode}.pdf`,
        previewUrl: attachment.previewUrl,
        byteSize: attachment.byteSize,
      },
    ];
  };

  const handleSave = (publishImmediately: boolean) => {
    setErrorMessage(null);
    const actorName = getActorDisplayName(role);
    const attachments = buildAttachments();

    if (editingNotice) {
      const result = reviseNotice(editingNotice.id, {
        title,
        body,
        importance,
        audience,
        residentIds: selectedResidentIds,
        attachments,
        changeNote: isRevisingPublished ? changeNote : undefined,
        actorName,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onOpenChange(false);
      onSaved(
        result.data,
        isRevisingPublished
          ? `Đã cập nhật "${result.data.title}" lên v${result.data.version}.`
          : `Đã lưu bản nháp "${result.data.title}".`,
      );
      return;
    }

    const result = createNotice({
      title,
      body,
      importance,
      audience,
      residentIds: selectedResidentIds,
      attachments,
      publishImmediately,
      actorName,
    });
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    onOpenChange(false);
    onSaved(
      result.data,
      publishImmediately
        ? `Đã phát hành "${result.data.title}" tới ${result.data.recipients.length} cư dân.`
        : `Đã lưu bản nháp "${result.data.title}".`,
    );
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSave(!isEditing);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-xl">
      <DialogHeader>
        <DialogTitle>
          {isRevisingPublished
            ? `Sửa thông báo · v${editingNotice.version + 1}`
            : isEditing
              ? 'Sửa bản nháp'
              : 'Soạn thông báo'}
        </DialogTitle>
        <DialogDescription>
          {isRevisingPublished
            ? 'Lưu thành phiên bản mới trong lịch sử chỉnh sửa.'
            : 'Gửi tới bảng tin cư dân trong cơ sở.'}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleFormSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        <Field>
          <FieldLabel htmlFor="notice-title">Tiêu đề</FieldLabel>
          <Input
            id="notice-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Nhập tiêu đề thông báo..."
            maxLength={200}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Phạm vi người nhận</FieldLabel>
            <RadioGroup
              value={audience}
              onValueChange={(nextValue) => {
                if (
                  nextValue === 'all_residents' ||
                  nextValue === 'selected_residents'
                ) {
                  setAudience(nextValue);
                }
              }}
              className="grid-cols-2 gap-2"
            >
              <Label
                htmlFor="audience-all"
                className={cn(
                  'flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors',
                  audience === 'all_residents'
                    ? 'border-primary/40 bg-primary/5 text-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                <RadioGroupItem id="audience-all" value="all_residents" />
                <span>Tất cả ({SAMPLE_RESIDENT_DIRECTORY.length})</span>
              </Label>

              <Label
                htmlFor="audience-selected"
                className={cn(
                  'flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors',
                  audience === 'selected_residents'
                    ? 'border-primary/40 bg-primary/5 text-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                <RadioGroupItem id="audience-selected" value="selected_residents" />
                <span>
                  {selectedResidentIds.length > 0
                    ? `Chọn (${selectedResidentIds.length})`
                    : 'Chọn cư dân'}
                </span>
              </Label>
            </RadioGroup>
          </Field>

          <Field>
            <FieldLabel htmlFor="notice-emergency">Mức độ ưu tiên</FieldLabel>
            <div className="flex h-9 items-center justify-between rounded-lg border border-border bg-card px-3">
              <Label
                htmlFor="notice-emergency"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.5 rounded-full',
                    importance === 'emergency'
                      ? 'bg-destructive'
                      : 'bg-muted-foreground/40',
                  )}
                />
                <span>Đánh dấu khẩn cấp</span>
              </Label>
              <Switch
                id="notice-emergency"
                size="sm"
                checked={importance === 'emergency'}
                onCheckedChange={(checked) =>
                  setImportance(checked ? 'emergency' : 'normal')
                }
              />
            </div>
          </Field>
        </div>

        {audience === 'selected_residents' && (
          <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={residentSearch}
                  onChange={(event) => setResidentSearch(event.target.value)}
                  placeholder="Tìm phòng hoặc tên..."
                  aria-label="Lọc cư dân"
                  className="h-8 bg-card pl-8 text-xs"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setSelectedResidentIds(
                    selectedResidentIds.length === SAMPLE_RESIDENT_DIRECTORY.length
                      ? []
                      : SAMPLE_RESIDENT_DIRECTORY.map((item) => item.id),
                  )
                }
              >
                {selectedResidentIds.length === SAMPLE_RESIDENT_DIRECTORY.length
                  ? 'Bỏ chọn'
                  : 'Chọn hết'}
              </Button>
            </div>

            <ScrollArea className="h-36">
              <div className="grid gap-1.5 pr-3 sm:grid-cols-2">
                {filteredResidents.map((resident) => {
                  const checked = selectedResidentIds.includes(resident.id);
                  return (
                    <button
                      key={resident.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleResident(resident.id)}
                      className={cn(
                        'flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        checked
                          ? 'border-primary/40 bg-primary/5 text-foreground'
                          : 'border-border bg-card text-foreground hover:bg-muted/40',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border',
                          checked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input bg-card',
                        )}
                      >
                        {checked && <Check className="size-2.5" />}
                      </span>
                      <span className="truncate">
                        <span className="font-medium tabular-nums">{resident.roomCode}</span>
                        <span className="mx-1 text-muted-foreground">·</span>
                        <span>{resident.fullName}</span>
                      </span>
                    </button>
                  );
                })}
                {filteredResidents.length === 0 && (
                  <div className="col-span-full py-3 text-center text-xs text-muted-foreground">
                    Không tìm thấy cư dân.
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="notice-body">Nội dung</FieldLabel>
          <Textarea
            id="notice-body"
            rows={4}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Nhập nội dung thông báo..."
            required
          />
        </Field>

        <EvidenceUploadField
          id="notice-attachment"
          label="Tệp đính kèm (tùy chọn)"
          hint="Ảnh hoặc PDF, tối đa 5 MB."
          sampleCodePrefix="TB"
          sampleTitle="Tệp đính kèm thông báo"
          value={attachment}
          onChange={setAttachment}
        />

        {isRevisingPublished && (
          <Field>
            <FieldLabel htmlFor="notice-change-note">Ghi chú chỉnh sửa</FieldLabel>
            <Input
              id="notice-change-note"
              value={changeNote}
              onChange={(event) => setChangeNote(event.target.value)}
              placeholder="Ví dụ: Đổi khung giờ cấp nước..."
              maxLength={240}
            />
          </Field>
        )}

        {errorMessage && <FieldError>{errorMessage}</FieldError>}

        <DialogFooter className="border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>

          {!isEditing ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSave(false)}
              >
                <Save data-icon="inline-start" aria-hidden="true" />
                Lưu nháp
              </Button>
              <Button type="submit" size="sm">
                <Send data-icon="inline-start" aria-hidden="true" />
                Phát hành
              </Button>
            </>
          ) : (
            <Button type="submit" size="sm">
              <Save data-icon="inline-start" aria-hidden="true" />
              {isRevisingPublished ? `Lưu v${editingNotice.version + 1}` : 'Lưu nháp'}
            </Button>
          )}
        </DialogFooter>
      </form>
    </Dialog>
  );
}
