import * as React from 'react';
import {
  CalendarClock,
  FileText,
  History,
  Paperclip,
  Pencil,
  Send,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import type { NoticeSampleItem } from '@/features/admin/data/sample-portal-data';

interface NoticeDetailSheetProps {
  notice: NoticeSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (notice: NoticeSampleItem) => void;
  onPublish: (notice: NoticeSampleItem) => void;
  onRequestWithdraw: (notice: NoticeSampleItem) => void;
  onRequestDeleteDraft: (notice: NoticeSampleItem) => void;
}

const NOTICE_STATUS_META: Record<
  NoticeSampleItem['status'],
  { label: string; tone: StatusTone }
> = {
  published: { label: 'Đã phát hành', tone: 'occupied' },
  draft: { label: 'Bản nháp', tone: 'expiring' },
  withdrawn: { label: 'Đã thu hồi', tone: 'neutral' },
};

function formatBytes(byteSize?: number): string {
  if (!byteSize) return '';
  if (byteSize < 1024) return `${byteSize} B`;
  if (byteSize < 1024 * 1024) return `${(byteSize / 1024).toFixed(1)} KB`;
  return `${(byteSize / (1024 * 1024)).toFixed(2)} MB`;
}

export function NoticeDetailSheet({
  notice,
  open,
  onOpenChange,
  onEdit,
  onPublish,
  onRequestWithdraw,
  onRequestDeleteDraft,
}: NoticeDetailSheetProps) {
  const [activeTab, setActiveTab] = React.useState('content');
  const [previewAttachment, setPreviewAttachment] =
    React.useState<PreviewEvidenceItem | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab('content');
      setPreviewAttachment(null);
    }
  }, [open, notice?.id]);

  if (!notice) {
    return null;
  }

  const statusMeta = NOTICE_STATUS_META[notice.status];
  const totalRecipients = notice.recipients.length;
  const readCount = notice.recipients.filter((r) => r.readAt !== null).length;
  const readPercent =
    totalRecipients > 0 ? Math.round((readCount / totalRecipients) * 100) : 0;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full overflow-y-auto bg-card sm:max-w-xl">
          <SheetHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-2 pr-6">
              <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} className="text-xs" />
              {notice.importance === 'emergency' && (
                <Badge variant="destructive">Khẩn cấp</Badge>
              )}
              <Badge variant="secondary" className="font-mono">
                v{notice.version}
              </Badge>
            </div>

            <SheetTitle className="mt-1 text-base leading-snug text-foreground">
              {notice.title}
            </SheetTitle>

            <SheetDescription className="text-xs tabular-nums">
              {notice.authorName} · {notice.publishedAt ?? notice.updatedAt}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 px-4 py-4">
            {notice.status === 'withdrawn' && (
              <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
                <div className="font-medium text-foreground">
                  Thu hồi {notice.withdrawnAt}
                  {notice.withdrawnBy ? ` · ${notice.withdrawnBy}` : ''}
                </div>
                {notice.withdrawalReason && (
                  <p className="mt-0.5 text-muted-foreground">{notice.withdrawalReason}</p>
                )}
              </div>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList variant="line" className="w-full justify-start border-b border-border pb-1">
                <TabsTrigger value="content" className="flex-none gap-1.5 px-3 text-xs">
                  <FileText className="size-3.5" aria-hidden="true" />
                  Nội dung
                </TabsTrigger>
                <TabsTrigger value="recipients" className="flex-none gap-1.5 px-3 text-xs">
                  <Users className="size-3.5" aria-hidden="true" />
                  Người nhận ({notice.status === 'draft' ? totalRecipients : `${readCount}/${totalRecipients}`})
                </TabsTrigger>
                <TabsTrigger value="revisions" className="flex-none gap-1.5 px-3 text-xs">
                  <History className="size-3.5" aria-hidden="true" />
                  Lịch sử ({notice.revisions.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="content" className="mt-4 space-y-4">
                <div className="space-y-2 border-b border-border pb-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">Phạm vi</span>
                    <span className="font-medium text-foreground tabular-nums">
                      {notice.audience === 'all_residents'
                        ? `Toàn bộ cư dân (${totalRecipients})`
                        : notice.audience === 'floor'
                          ? `Tầng ${notice.targetFilter || '—'} (${totalRecipients} cư dân)`
                          : notice.audience === 'rooms'
                            ? `Phòng ${notice.targetFilter || '—'} (${totalRecipients} cư dân)`
                            : `${totalRecipients} cư dân được chọn`}
                    </span>
                  </div>
                  {(notice.visibleFromLabel || notice.expiresAtLabel) && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <CalendarClock className="size-3.5" aria-hidden="true" />
                        Lịch hiển thị
                      </span>
                      <span className="font-medium text-foreground tabular-nums">
                        {notice.visibleFromLabel ? `Từ ${notice.visibleFromLabel}` : 'Hiện ngay'}
                        {notice.expiresAtLabel ? ` · Tự thu hồi ${notice.expiresAtLabel}` : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {notice.body}
                </div>

                {notice.attachments.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-4">
                    <div className="text-xs font-medium text-muted-foreground">
                      Tệp đính kèm
                    </div>
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {notice.attachments.map((file) => (
                        <li
                          key={file.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Paperclip
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-muted-foreground"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-medium text-foreground">
                                {file.fileName}
                              </div>
                              {file.byteSize && (
                                <div className="text-[11px] text-muted-foreground tabular-nums">
                                  {formatBytes(file.byteSize)}
                                </div>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() =>
                              setPreviewAttachment({
                                title: notice.title,
                                code: file.evidenceCode,
                                subtitle: file.fileName,
                                previewUrl: file.previewUrl,
                              })
                            }
                          >
                            Xem
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="recipients" className="mt-4 space-y-3">
                {notice.status !== 'draft' && (
                  <div className="rounded-lg border border-border bg-muted/25 px-3.5 py-2.5">
                    <Progress
                      value={readPercent}
                      className="gap-2"
                      indicatorClassName={
                        readPercent > 0
                          ? 'bg-[var(--status-occupied)]'
                          : 'bg-muted-foreground/30'
                      }
                    >
                      <ProgressLabel className="text-xs font-normal text-muted-foreground">
                        Đã đọc in-app ({readCount}/{totalRecipients})
                      </ProgressLabel>
                      <ProgressValue className="text-xs font-medium text-foreground" />
                    </Progress>
                  </div>
                )}

                <ScrollArea className="max-h-96 rounded-lg border border-border">
                  <div className="divide-y divide-border">
                    {notice.recipients.map((recipient) => (
                      <div
                        key={recipient.residentId}
                        className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-medium text-foreground tabular-nums">
                            {recipient.roomCode}
                          </span>
                          <span className="mx-1.5 text-muted-foreground">·</span>
                          <span className="text-foreground">{recipient.residentName}</span>
                        </div>
                        {notice.status === 'draft' ? (
                          <span className="shrink-0 text-muted-foreground">Chờ gửi</span>
                        ) : recipient.readAt ? (
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {recipient.readAt}
                            </span>
                            <StatusIndicator label="Đã đọc" tone="occupied" className="text-xs" />
                          </div>
                        ) : (
                          <StatusIndicator label="Chưa đọc" tone="neutral" className="text-xs" />
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="revisions" className="mt-4">
                {notice.revisions.length === 0 ? (
                  <div className="rounded-lg border border-border bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
                    Chưa có phiên bản phát hành.
                  </div>
                ) : (
                  <ol className="divide-y divide-border rounded-lg border border-border">
                    {notice.revisions.map((rev) => (
                      <li key={rev.version} className="space-y-1 px-3.5 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-foreground">
                              v{rev.version}
                            </span>
                            <span className="text-muted-foreground">{rev.actorName}</span>
                          </div>
                          <span className="text-muted-foreground tabular-nums">
                            {rev.occurredAt}
                          </span>
                        </div>
                        <p className="text-foreground">{rev.changeNote}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </TabsContent>
            </Tabs>
          </div>

          <SheetFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t border-border bg-card pt-3">
            <div>
              {notice.status === 'draft' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-[var(--status-overdue)] hover:text-[var(--status-overdue)]"
                  onClick={() => onRequestDeleteDraft(notice)}
                >
                  <Trash2 data-icon="inline-start" aria-hidden="true" />
                  Xóa nháp
                </Button>
              )}
              {notice.status === 'published' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onRequestWithdraw(notice)}
                >
                  <Undo2 data-icon="inline-start" aria-hidden="true" />
                  Thu hồi
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {notice.status === 'draft' && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onEdit(notice)}
                  >
                    <Pencil data-icon="inline-start" aria-hidden="true" />
                    Sửa
                  </Button>
                  <Button type="button" size="sm" onClick={() => onPublish(notice)}>
                    <Send data-icon="inline-start" aria-hidden="true" />
                    Phát hành
                  </Button>
                </>
              )}
              {notice.status === 'published' && (
                <Button type="button" size="sm" onClick={() => onEdit(notice)}>
                  <Pencil data-icon="inline-start" aria-hidden="true" />
                  Sửa (v{notice.version + 1})
                </Button>
              )}
              {notice.status === 'withdrawn' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Đóng
                </Button>
              )}
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <EvidencePreviewDialog
        item={previewAttachment}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewAttachment(null);
        }}
      />
    </>
  );
}
