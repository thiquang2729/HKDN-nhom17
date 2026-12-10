import * as React from 'react';
import {
  CalendarClock,
  Check,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  buildCodeFromFileName,
  type EvidenceAttachmentValue,
} from '@/features/admin/components/evidence-upload-field';
import { uploadFileApi } from '@/lib/files-api';
import {
  compressImageForUpload,
  isImageFile,
} from '@/lib/image-compression';
import type {
  NoticeAudience,
  NoticeImportance,
  NoticeResidentDirectoryItem,
  NoticeSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  createNoticeApi,
  reviseNoticeApi,
} from '@/features/admin/lib/notices-api';
import { cn } from '@/lib/utils';

interface NoticeComposerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingNotice: NoticeSampleItem | null;
  residentDirectory: readonly NoticeResidentDirectoryItem[];
  onSaved: (notice: NoticeSampleItem, message: string) => void;
}

function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function defaultScheduleRange(): { start: string; end: string } {
  const now = new Date();
  now.setSeconds(0, 0);
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    start: toDateTimeLocalValue(now.toISOString()),
    end: toDateTimeLocalValue(end.toISOString()),
  };
}

function fromDateTimeLocalValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function NoticeComposerDialog({
  open,
  onOpenChange,
  editingNotice,
  residentDirectory,
  onSaved,
}: NoticeComposerDialogProps) {
  const isEditing = editingNotice !== null;
  const isRevisingPublished = editingNotice?.status === 'published';

  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [importance, setImportance] = React.useState<NoticeImportance>('normal');
  const [audience, setAudience] = React.useState<NoticeAudience>('all_residents');
  const [selectedResidentIds, setSelectedResidentIds] = React.useState<string[]>([]);
  const [targetFilter, setTargetFilter] = React.useState('');
  const [residentSearch, setResidentSearch] = React.useState('');
  const [attachments, setAttachments] = React.useState<EvidenceAttachmentValue[]>([]);
  const [attachmentError, setAttachmentError] = React.useState<string | null>(null);
  const [isCompressingFiles, setIsCompressingFiles] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [changeNote, setChangeNote] = React.useState('');
  const [scheduleEnabled, setScheduleEnabled] = React.useState(false);
  const [visibleFromLocal, setVisibleFromLocal] = React.useState('');
  const [expiresAtLocal, setExpiresAtLocal] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = React.useState<'draft' | 'publish' | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setAttachmentError(null);
    setResidentSearch('');
    setChangeNote('');

    if (editingNotice) {
      setTitle(editingNotice.title);
      setBody(editingNotice.body);
      setImportance(editingNotice.importance);
      setAudience(editingNotice.audience);
      setTargetFilter(editingNotice.targetFilter ?? '');
      setSelectedResidentIds(
        editingNotice.audience === 'selected_residents' ? [...editingNotice.recipientIds] : [],
      );
      setAttachments(
        editingNotice.attachments.map((att) => ({
          fileId: att.fileId ?? undefined,
          evidenceCode: att.evidenceCode,
          fileName: att.fileName,
          previewUrl: att.previewUrl,
          byteSize: att.byteSize,
        })),
      );
      const hasSchedule = Boolean(editingNotice.visibleFrom || editingNotice.expiresAt);
      setScheduleEnabled(hasSchedule);
      setVisibleFromLocal(toDateTimeLocalValue(editingNotice.visibleFrom));
      setExpiresAtLocal(toDateTimeLocalValue(editingNotice.expiresAt));
    } else {
      setTitle('');
      setBody('');
      setImportance('normal');
      setAudience('all_residents');
      setTargetFilter('');
      setSelectedResidentIds([]);
      setAttachments([]);
      setScheduleEnabled(false);
      setVisibleFromLocal('');
      setExpiresAtLocal('');
    }
  }, [open, editingNotice]);

  const filteredResidents = React.useMemo(() => {
    const query = residentSearch.trim().toLowerCase();
    if (!query) return residentDirectory;
    return residentDirectory.filter(
      (item) =>
        item.roomCode.toLowerCase().includes(query) ||
        item.fullName.toLowerCase().includes(query) ||
        item.floorName.toLowerCase().includes(query),
    );
  }, [residentSearch, residentDirectory]);

  const toggleResident = (residentId: string) => {
    setSelectedResidentIds((prev) =>
      prev.includes(residentId)
        ? prev.filter((id) => id !== residentId)
        : [...prev, residentId],
    );
  };

  const handleSelectFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selectedFiles.length === 0) return;

    if (attachments.length + selectedFiles.length > 10) {
      setAttachmentError('Tối đa 10 tệp đính kèm cho mỗi thông báo.');
      return;
    }

    const MAX_PDF_BYTES = 5 * 1024 * 1024;

    for (const file of selectedFiles) {
      const isPdf =
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');
      const isImage = isImageFile(file);

      if (isPdf) {
        if (file.size > MAX_PDF_BYTES) {
          setAttachmentError(`Tệp PDF "${file.name}" vượt quá giới hạn 5 MB.`);
          return;
        }
      } else if (!isImage) {
        setAttachmentError(
          `Tệp "${file.name}" không hợp lệ. Chỉ hỗ trợ ảnh hoặc PDF.`,
        );
        return;
      }
    }

    setAttachmentError(null);
    setIsCompressingFiles(true);
    try {
      const localItems: EvidenceAttachmentValue[] = [];
      for (const file of selectedFiles) {
        const isPdf =
          file.type === 'application/pdf' ||
          file.name.toLowerCase().endsWith('.pdf');
        if (isPdf) {
          localItems.push({
            file,
            evidenceCode: buildCodeFromFileName(file.name, 'TB'),
            fileName: file.name,
            mimeType: 'application/pdf',
            byteSize: file.size,
            previewUrl: URL.createObjectURL(file),
          });
        } else {
          const compressed = await compressImageForUpload(
            file,
            'notice_attachment',
            file.name,
          );
          localItems.push({
            file: compressed.blob,
            evidenceCode: buildCodeFromFileName(compressed.fileName, 'TB'),
            fileName: compressed.fileName,
            mimeType: compressed.mimeType,
            byteSize: compressed.byteSize,
            previewUrl: URL.createObjectURL(compressed.blob),
          });
        }
      }
      setAttachments((prev) => [...prev, ...localItems]);
    } catch (err) {
      setAttachmentError(
        err instanceof Error
          ? err.message
          : 'Không thể xử lý nén ảnh đính kèm. Vui lòng thử lại.',
      );
    } finally {
      setIsCompressingFiles(false);
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments((prev) => {
      const target = prev[index];
      if (target?.file && target.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const uploadAndBuildAttachmentsPayload = async () => {
    const resolved = await Promise.all(
      attachments.map(async (item) => {
        if (item.fileId) {
          return {
            fileId: item.fileId,
            evidenceCode: item.evidenceCode,
            fileName: item.fileName ?? `${item.evidenceCode}.pdf`,
            byteSize: item.byteSize ?? null,
          };
        }
        if (item.file) {
          const uploaded = await uploadFileApi(item.file, 'notice_attachment', {
            fileName: item.fileName,
          });
          return {
            fileId: uploaded.id,
            evidenceCode: item.evidenceCode,
            fileName: uploaded.fileName,
            byteSize: uploaded.byteSize,
          };
        }
        return null;
      }),
    );
    return resolved.filter((x): x is NonNullable<typeof x> => x !== null);
  };

  const handleSave = async (publishImmediately: boolean) => {
    if (submittingMode !== null) return;
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (trimmedTitle.length < 3) {
      setErrorMessage('Tiêu đề cần ít nhất 3 ký tự.');
      return;
    }
    if (trimmedBody.length < 5) {
      setErrorMessage('Nội dung cần ít nhất 5 ký tự.');
      return;
    }
    if (audience === 'selected_residents' && selectedResidentIds.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất một cư dân nhận thông báo.');
      return;
    }
    const normalizedFilter = targetFilter
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
    if ((audience === 'floor' || audience === 'rooms') && !normalizedFilter) {
      setErrorMessage(
        audience === 'floor'
          ? 'Vui lòng nhập hoặc chọn ít nhất một tầng nhận thông báo.'
          : 'Vui lòng nhập hoặc chọn ít nhất một mã phòng nhận thông báo.',
      );
      return;
    }

    const visibleFrom = scheduleEnabled ? fromDateTimeLocalValue(visibleFromLocal) : null;
    const expiresAt = scheduleEnabled ? fromDateTimeLocalValue(expiresAtLocal) : null;

    if (scheduleEnabled && !visibleFrom && !expiresAt) {
      setErrorMessage('Vui lòng chọn ít nhất ngày bắt đầu hiển thị hoặc ngày hết hạn.');
      return;
    }
    if (visibleFrom && expiresAt && Date.parse(expiresAt) <= Date.parse(visibleFrom)) {
      setErrorMessage('Thời điểm hết hạn phải sau thời điểm bắt đầu hiển thị.');
      return;
    }
    if (
      (publishImmediately || isRevisingPublished) &&
      expiresAt &&
      Date.parse(expiresAt) <= Date.now()
    ) {
      setErrorMessage('Thời điểm hết hạn phải ở tương lai.');
      return;
    }

    setSubmittingMode(publishImmediately ? 'publish' : 'draft');

    try {
      const attachments = await uploadAndBuildAttachmentsPayload();
      if (editingNotice) {
        const updated = await reviseNoticeApi(
          editingNotice.id,
          {
            title: trimmedTitle,
            body: trimmedBody,
            importance,
            targetScope: audience,
            targetFilter:
              audience === 'floor' || audience === 'rooms' ? normalizedFilter : null,
            residentIds: audience === 'selected_residents' ? selectedResidentIds : [],
            attachments,
            changeNote: isRevisingPublished ? changeNote.trim() || undefined : undefined,
            visibleFrom,
            expiresAt,
          },
          editingNotice.etag,
        );
        onOpenChange(false);
        onSaved(
          updated,
          isRevisingPublished
            ? `Đã cập nhật "${updated.title}" lên v${updated.version}.`
            : `Đã lưu bản nháp "${updated.title}".`,
        );
        return;
      }

      const created = await createNoticeApi({
        title: trimmedTitle,
        body: trimmedBody,
        importance,
        targetScope: audience,
        targetFilter:
          audience === 'floor' || audience === 'rooms' ? normalizedFilter : null,
        residentIds: audience === 'selected_residents' ? selectedResidentIds : [],
        attachments,
        publishImmediately,
        visibleFrom,
        expiresAt,
      });
      onOpenChange(false);
      onSaved(
        created,
        publishImmediately
          ? `Đã phát hành "${created.title}" tới ${created.recipients.length} cư dân.`
          : `Đã lưu bản nháp "${created.title}".`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Không thể lưu thông báo.',
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSave(!isEditing);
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

        <div className="space-y-3">
          <Field>
            <FieldLabel>Phạm vi người nhận</FieldLabel>
            <RadioGroup
              value={audience}
              onValueChange={(nextValue) => {
                if (
                  nextValue === 'all_residents' ||
                  nextValue === 'selected_residents' ||
                  nextValue === 'floor' ||
                  nextValue === 'rooms'
                ) {
                  setAudience(nextValue);
                }
              }}
              className="grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {(
                [
                  {
                    value: 'all_residents',
                    id: 'audience-all',
                    label: `Tất cả (${residentDirectory.length})`,
                  },
                  {
                    value: 'selected_residents',
                    id: 'audience-selected',
                    label:
                      selectedResidentIds.length > 0
                        ? `Chọn (${selectedResidentIds.length})`
                        : 'Chọn cư dân',
                  },
                  {
                    value: 'floor',
                    id: 'audience-floor',
                    label: 'Theo tầng',
                  },
                  {
                    value: 'rooms',
                    id: 'audience-rooms',
                    label: 'Theo phòng',
                  },
                ] as const
              ).map((opt) => (
                <Label
                  key={opt.value}
                  htmlFor={opt.id}
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors',
                    audience === opt.value
                      ? 'border-primary/40 bg-primary/5 text-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  <RadioGroupItem id={opt.id} value={opt.value} />
                  <span className="truncate">{opt.label}</span>
                </Label>
              ))}
            </RadioGroup>
          </Field>

          {(audience === 'floor' || audience === 'rooms') && (
            <Field>
              <FieldLabel htmlFor="notice-target-filter">
                {audience === 'floor'
                  ? 'Các tầng nhận thông báo (ngăn cách bằng dấu phẩy)'
                  : 'Các mã phòng nhận thông báo (ngăn cách bằng dấu phẩy)'}
              </FieldLabel>
              <Input
                id="notice-target-filter"
                value={targetFilter}
                onChange={(e) => setTargetFilter(e.target.value)}
                placeholder={audience === 'floor' ? 'Ví dụ: 1, 2, 3' : 'Ví dụ: P.101, P.203'}
                maxLength={500}
              />
              {residentDirectory.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Array.from(
                    new Set(
                      audience === 'floor'
                        ? residentDirectory
                            .map((r) => {
                              if (typeof r.floor === 'number') return String(r.floor);
                              const m = r.floorName.match(/\d+/);
                              return m?.[0] ?? '';
                            })
                            .filter(Boolean)
                        : residentDirectory
                            .map((r) => r.roomCode)
                            .filter((code) => code && code !== 'Chưa gán phòng'),
                    ),
                  ).map((tokenValue) => {
                    const currentTokens = targetFilter
                      .split(',')
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean);
                    const active = currentTokens.includes(tokenValue.toLowerCase());
                    return (
                      <button
                        key={tokenValue}
                        type="button"
                        onClick={() => {
                          const rawList = targetFilter
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const nextList = active
                            ? rawList.filter(
                                (s) => s.toLowerCase() !== tokenValue.toLowerCase(),
                              )
                            : [...rawList, tokenValue];
                          setTargetFilter(nextList.join(', '));
                        }}
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-xs transition-colors',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {audience === 'floor' ? `Tầng ${tokenValue}` : tokenValue}
                      </button>
                    );
                  })}
                </div>
              )}
            </Field>
          )}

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
                    selectedResidentIds.length === residentDirectory.length
                      ? []
                      : residentDirectory.map((item) => item.id),
                  )
                }
              >
                {selectedResidentIds.length === residentDirectory.length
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

        <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-3">
            <Label
              htmlFor="notice-schedule-toggle"
              className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
            >
              <CalendarClock className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Hẹn lịch hiển thị &amp; tự thu hồi</span>
            </Label>
            <Switch
              id="notice-schedule-toggle"
              size="sm"
              checked={scheduleEnabled}
              onCheckedChange={(checked) => {
                setScheduleEnabled(checked);
                if (checked) {
                  if (!visibleFromLocal && !expiresAtLocal) {
                    const defaults = defaultScheduleRange();
                    setVisibleFromLocal(defaults.start);
                    setExpiresAtLocal(defaults.end);
                  }
                } else {
                  setVisibleFromLocal('');
                  setExpiresAtLocal('');
                }
              }}
            />
          </div>

          {scheduleEnabled && (
            <div className="space-y-3 border-t border-border pt-3">
              <Field>
                <FieldLabel htmlFor="notice-visible-from" className="text-xs">
                  Bắt đầu hiện
                </FieldLabel>
                <DateTimePicker
                  id="notice-visible-from"
                  timeId="notice-visible-from-time"
                  value={visibleFromLocal}
                  onChange={setVisibleFromLocal}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="notice-expires-at" className="text-xs">
                  Hết hạn &amp; tự thu hồi
                </FieldLabel>
                <DateTimePicker
                  id="notice-expires-at"
                  timeId="notice-expires-at-time"
                  value={expiresAtLocal}
                  onChange={setExpiresAtLocal}
                />
              </Field>
            </div>
          )}
        </div>

        <Field data-invalid={attachmentError ? true : undefined}>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="notice-attachment-input">
              Tệp đính kèm ({attachments.length}/10)
            </FieldLabel>
            {attachments.length < 10 && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                isDisabled={isCompressingFiles}
                onClick={() => fileInputRef.current?.click()}
              >
                {isCompressingFiles ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Upload data-icon="inline-start" aria-hidden="true" />
                )}
                {isCompressingFiles ? 'Đang nén…' : 'Thêm tệp'}
              </Button>
            )}
          </div>

          <input
            ref={fileInputRef}
            id="notice-attachment-input"
            type="file"
            multiple
            accept="image/*,application/pdf"
            onChange={(event) => void handleSelectFiles(event)}
            className="sr-only"
          />

          {attachments.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-input bg-card px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <Paperclip aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">
                  {isCompressingFiles
                    ? 'Đang nén ảnh trước khi đính kèm…'
                    : 'Chưa có tệp đính kèm (ảnh tự động nén hoặc PDF ≤ 5 MB/tệp)'}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isDisabled={isCompressingFiles}
                onClick={() => fileInputRef.current?.click()}
              >
                {isCompressingFiles ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Upload data-icon="inline-start" aria-hidden="true" />
                )}
                {isCompressingFiles ? 'Đang nén…' : 'Chọn tệp'}
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {attachments.map((att, idx) => {
                const isPdf = Boolean(
                  att.previewUrl?.startsWith('data:application/pdf') ||
                    att.fileName?.toLowerCase().endsWith('.pdf'),
                );
                return (
                  <div
                    key={`${att.evidenceCode}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {att.previewUrl && !isPdf ? (
                        <img
                          src={att.previewUrl}
                          alt={att.fileName ?? att.evidenceCode}
                          className="h-9 w-12 shrink-0 rounded border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded border border-border bg-muted/40 text-muted-foreground">
                          {isPdf ? (
                            <FileText aria-hidden="true" className="size-4 text-primary" />
                          ) : (
                            <ImageIcon aria-hidden="true" className="size-4" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 text-xs">
                        <p className="truncate font-medium text-foreground">
                          {att.fileName ?? att.evidenceCode}
                        </p>
                        <p className="truncate text-muted-foreground">
                          {att.evidenceCode}
                          {typeof att.byteSize === 'number'
                            ? ` · ${Math.max(1, Math.round(att.byteSize / 1024))} KB`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Xóa tệp ${att.fileName ?? att.evidenceCode}`}
                      onClick={() => handleRemoveAttachment(idx)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          <FieldDescription>
            Ảnh mọi kích thước (tự động nén trước khi tải lên) hoặc PDF tối đa 5 MB/tệp (tối đa 10 tệp).
          </FieldDescription>
          {attachmentError && <FieldError>{attachmentError}</FieldError>}
        </Field>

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
            isDisabled={submittingMode !== null}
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
                isDisabled={submittingMode !== null || isCompressingFiles}
                onClick={() => void handleSave(false)}
              >
                {submittingMode === 'draft' ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Save data-icon="inline-start" aria-hidden="true" />
                )}
                Lưu nháp
              </Button>
              <Button
                type="submit"
                size="sm"
                isDisabled={submittingMode !== null || isCompressingFiles}
              >
                {submittingMode === 'publish' ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Send data-icon="inline-start" aria-hidden="true" />
                )}
                Phát hành
              </Button>
            </>
          ) : (
            <Button
              type="submit"
              size="sm"
              isDisabled={submittingMode !== null || isCompressingFiles}
            >
              {submittingMode !== null ? (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              ) : (
                <Save data-icon="inline-start" aria-hidden="true" />
              )}
              {isRevisingPublished ? `Lưu v${editingNotice.version + 1}` : 'Lưu nháp'}
            </Button>
          )}
        </DialogFooter>
      </form>
    </Dialog>
  );
}
