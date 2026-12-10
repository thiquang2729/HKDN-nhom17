import * as React from 'react';
import {
  Film,
  Paperclip,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import type {
  TicketPriority,
} from '@/features/admin/data/sample-portal-data';
import { formatVnd } from '@/features/admin/lib/format';
import {
  fetchTicketByIdApi,
  isTicketConflictError,
  updateTicketApi,
  type AdminTicketAssignee,
  type AdminTicketItem,
  type AdminTicketStatus,
} from '@/features/admin/lib/tickets-api';

interface TicketDetailSheetProps {
  ticket: AdminTicketItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignees: AdminTicketAssignee[];
  onUpdated: (ticket: AdminTicketItem, message: string) => void;
}

export const TICKET_STATUS_META: Record<AdminTicketStatus, { label: string; tone: StatusTone }> = {
  new: { label: 'Mới tiếp nhận', tone: 'expiring' },
  assigned: { label: 'Đang xử lý', tone: 'reserved' },
  in_progress: { label: 'Đang xử lý', tone: 'maintenance' },
  awaiting_acceptance: { label: 'Đang xử lý', tone: 'occupied' },
  reopened: { label: 'Xử lý lại', tone: 'overdue' },
  completed: { label: 'Hoàn tất', tone: 'occupied' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
};

export const TICKET_PRIORITY_META: Record<
  TicketPriority,
  { label: string; variant: 'destructive' | 'secondary' | 'outline' }
> = {
  urgent: { label: 'Khẩn cấp', variant: 'destructive' },
  high: { label: 'Cao', variant: 'secondary' },
  normal: { label: 'Bình thường', variant: 'outline' },
  low: { label: 'Thấp', variant: 'outline' },
};

function formatBytes(byteSize?: number): string {
  if (!byteSize) return '';
  if (byteSize < 1024) return `${byteSize} B`;
  if (byteSize < 1024 * 1024) return `${(byteSize / 1024).toFixed(1)} KB`;
  return `${(byteSize / (1024 * 1024)).toFixed(2)} MB`;
}

export function TicketDetailSheet({
  ticket,
  open,
  onOpenChange,
  assignees,
  onUpdated,
}: TicketDetailSheetProps) {
  const [previewAttachment, setPreviewAttachment] =
    React.useState<PreviewEvidenceItem | null>(null);

  const [cancelling, setCancelling] = React.useState(false);
  const [assigneeId, setAssigneeId] = React.useState<string>('');
  const [externalContractorNote, setExternalContractorNote] = React.useState('');
  const [costVndInput, setCostVndInput] = React.useState('0');
  const [workLogNote, setWorkLogNote] = React.useState('');
  const [cancelledReason, setCancelledReason] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [hasConflict, setHasConflict] = React.useState(false);
  const [isReloadingLatest, setIsReloadingLatest] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);


  const syncedTicketIdRef = React.useRef<string | null>(null);
  const syncedVersionRef = React.useRef<number | null>(null);
  const preserveDraftOnReloadRef = React.useRef(false);

  React.useEffect(() => {
    if (!open || !ticket) {
      syncedTicketIdRef.current = null;
      syncedVersionRef.current = null;
      preserveDraftOnReloadRef.current = false;
      return;
    }

    const isSameTicket = syncedTicketIdRef.current === ticket.id;
    const isSameVersion = syncedVersionRef.current === ticket.version;
    if (isSameTicket && isSameVersion) return;

    syncedTicketIdRef.current = ticket.id;
    syncedVersionRef.current = ticket.version;

    if (preserveDraftOnReloadRef.current && isSameTicket) {
      preserveDraftOnReloadRef.current = false;
      setHasConflict(false);
      setFormError(null);
      return;
    }

    setPreviewAttachment(null);
    setCancelling(false);
    setAssigneeId(ticket.assigneeId ?? '');
    setExternalContractorNote(ticket.externalContractorNote ?? '');
    setCostVndInput(String(ticket.costVnd));
    setWorkLogNote('');
    setCancelledReason(ticket.cancelledReason ?? '');
    setFormError(null);
    setHasConflict(false);
    setIsReloadingLatest(false);
    setIsSaving(false);
  }, [open, ticket]);

  if (!ticket) {
    return null;
  }

  const statusMeta = TICKET_STATUS_META[ticket.status];
  const priorityMeta = TICKET_PRIORITY_META[ticket.priority];
  const isTerminal = ticket.status === 'completed' || ticket.status === 'cancelled';
  const isProcessing = ticket.status === 'assigned' || ticket.status === 'in_progress' || ticket.status === 'awaiting_acceptance';
  const effectiveStatus = cancelling ? 'cancelled' : isProcessing ? 'completed' : 'in_progress';
  const isCostLocked = ticket.surchargeStatus === 'billed';

  const handleReloadLatest = async () => {
    if (isReloadingLatest) return;
    setIsReloadingLatest(true);
    try {
      const latest = await fetchTicketByIdApi(ticket.id);
      preserveDraftOnReloadRef.current = true;
      onUpdated(
        latest,
        `Đã tải phiên bản mới nhất (${latest.ticketNumber} · v${latest.version}). Vui lòng rà soát trước khi lưu lại.`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tải lại yêu cầu sửa chữa.');
    } finally {
      setIsReloadingLatest(false);
    }
  };

  const handleSaveDispatch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setHasConflict(false);

    if (cancelling && cancelledReason.trim().length < 3) {
      setFormError('Vui lòng nhập lý do hủy yêu cầu (tối thiểu 3 ký tự).');
      return;
    }

    if (effectiveStatus === 'in_progress' && !assigneeId && !externalContractorNote.trim()) {
      setFormError('Chọn người phụ trách hoặc nhập thông tin thợ ngoài.');
      return;
    }

    const parsedCost = Number(costVndInput || 0);
    const costAllocation = parsedCost > 0 ? 'expense' : 'none';
    const costChanged = !isCostLocked &&
      (costAllocation !== ticket.costAllocation || parsedCost !== ticket.costVnd);

    setIsSaving(true);
    try {
      const updated = await updateTicketApi(ticket.id, {
        expectedVersion: ticket.version,
        status: effectiveStatus,
        assigneeId: assigneeId || null,
        externalContractorNote: externalContractorNote.trim() || null,
        ...(costChanged ? { costAllocation, costVnd: parsedCost } : {}),
        ...(workLogNote.trim() ? { workLogNote: workLogNote.trim() } : {}),
        ...(effectiveStatus === 'cancelled' ? { cancelledReason: cancelledReason.trim() } : {}),
      });

      setWorkLogNote('');
      onUpdated(
        updated,
        `Đã cập nhật sự cố ${updated.ticketNumber} (${TICKET_STATUS_META[updated.status].label}).`,
      );
    } catch (err) {
      if (isTicketConflictError(err)) {
        setHasConflict(true);
      }
      setFormError(err instanceof Error ? err.message : 'Không thể cập nhật yêu cầu sửa chữa.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full overflow-y-auto bg-card sm:max-w-xl">
          <SheetHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-2 pr-6">
              <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} className="text-xs" />
              <Badge variant={priorityMeta.variant}>{priorityMeta.label}</Badge>
              <Badge variant="outline" className="font-mono">
                {ticket.ticketNumber} · v{ticket.version}
              </Badge>
            </div>

            <SheetTitle className="mt-1 text-base leading-snug text-foreground">
              {ticket.title}
            </SheetTitle>

            <SheetDescription className="text-xs tabular-nums">
              Phòng {ticket.roomCode} · {ticket.residentName ?? 'Phòng trống'} · {ticket.createdAt}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 px-4 py-4">
            {ticket.status === 'reopened' && ticket.acceptanceNote && (
              <div className="rounded-lg border border-[var(--status-overdue)]/30 bg-[var(--status-overdue)]/5 px-3.5 py-2.5 text-xs">
                <div className="font-medium text-[var(--status-overdue)]">
                  Cư dân yêu cầu xử lý lại
                </div>
                <p className="mt-0.5 text-foreground">{ticket.acceptanceNote}</p>
              </div>
            )}

            {ticket.status === 'cancelled' && ticket.cancelledReason && (
              <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
                <div className="font-medium text-foreground">Lý do hủy</div>
                <p className="mt-0.5 text-muted-foreground">{ticket.cancelledReason}</p>
              </div>
            )}

            <section aria-labelledby="ticket-report-heading" className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
              <h3 id="ticket-report-heading" className="font-semibold">Thông tin báo cáo</h3>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Danh mục</dt>
                  <dd className="font-medium">{ticket.category}</dd>
                </div>
                {isTerminal && (
                  <div>
                    <dt className="text-muted-foreground">Chi phí sửa chữa</dt>
                    <dd className="font-medium tabular-nums">{formatVnd(ticket.costVnd)}</dd>
                  </div>
                )}
              </dl>

              <div>
                <div className="text-xs font-medium text-muted-foreground">Mô tả sự cố</div>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {ticket.description}
                </p>
              </div>

              {ticket.attachments.length > 0 && (
                <div className="space-y-2 border-t border-border pt-4">
                  <div className="text-xs font-medium text-muted-foreground">
                    Ảnh / tệp hiện trạng
                  </div>
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {ticket.attachments.map((file) => (
                      <li
                        key={file.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {file.mediaKind === 'video' ? (
                            <Film
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-muted-foreground"
                            />
                          ) : (
                            <Paperclip
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-muted-foreground"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-medium text-foreground">
                              {file.fileName}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                              {file.mediaKind === 'video' && (
                                <span>
                                  Video
                                  {file.durationSeconds ? ` · ${file.durationSeconds}s` : ''}
                                </span>
                              )}
                              {file.byteSize && <span>{formatBytes(file.byteSize)}</span>}
                            </div>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            setPreviewAttachment({
                              title: `${ticket.ticketNumber} · Phòng ${ticket.roomCode}`,
                              code: file.evidenceCode,
                              subtitle: file.fileName,
                              previewUrl: file.previewUrl,
                              mediaKind: file.mediaKind,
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
            </section>

            <section aria-labelledby="ticket-dispatch-heading" className="space-y-3">
              <h3 id="ticket-dispatch-heading" className="font-semibold">Xử lý &amp; chi phí</h3>
              {isTerminal ? (
                <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                  {ticket.status === 'completed'
                    ? 'Yêu cầu đã hoàn tất.'
                    : 'Yêu cầu này đã bị hủy nên không thể cập nhật thêm.'}
                </div>
              ) : (
                <form onSubmit={handleSaveDispatch} className="space-y-4">
                  {cancelling && (
                    <Field>
                      <FieldLabel htmlFor="detail-cancel-reason">Lý do hủy</FieldLabel>
                      <Textarea
                        id="detail-cancel-reason"
                        rows={2}
                        value={cancelledReason}
                        onChange={(event) => setCancelledReason(event.target.value)}
                        placeholder="Ví dụ: Tạo trùng yêu cầu hoặc sự cố đã tự khắc phục..."
                        disabled={isSaving}
                        required
                      />
                    </Field>
                  )}

                  <Field>
                    <FieldLabel htmlFor="detail-assignee">Người phụ trách</FieldLabel>
                    <NativeSelect
                      id="detail-assignee"
                      value={assigneeId}
                      onChange={(event) => setAssigneeId(event.target.value)}
                      disabled={isSaving}
                    >
                      <option value="">Chưa phân công</option>
                      {assignees.map((staff) => (
                        <option key={staff.id} value={staff.id}>
                          {staff.displayName} ({staff.role === 'admin' ? 'Admin' : 'Manager'})
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="detail-contractor">Thợ ngoài (nếu có)</FieldLabel>
                    <Input
                      id="detail-contractor"
                      value={externalContractorNote}
                      onChange={(event) => setExternalContractorNote(event.target.value)}
                      placeholder="Tên đơn vị / SĐT thợ thuê ngoài"
                      disabled={isSaving}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="detail-cost">Chi phí chủ nhà (đ)</FieldLabel>
                    <Input id="detail-cost" type="number" min={0} max={1000000000} step={1}
                      value={costVndInput}
                      onChange={(event) => setCostVndInput(event.target.value)}
                      disabled={isSaving || isCostLocked || cancelling}
                      className="tabular-nums"
                    />
                    {isCostLocked && <FieldDescription>Khoản cũ đã ghi trên hóa đơn.</FieldDescription>}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="detail-worklog">Ghi chú cập nhật (tùy chọn)</FieldLabel>
                    <Textarea
                      id="detail-worklog"
                      rows={2}
                      value={workLogNote}
                      onChange={(event) => setWorkLogNote(event.target.value)}
                      placeholder="Ghi nhận vật tư đã thay, kết quả kiểm tra..."
                      disabled={isSaving}
                    />
                  </Field>

                  {formError && <FieldError>{formError}</FieldError>}

                  {hasConflict && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--status-overdue)]/30 bg-[var(--status-overdue)]/5 px-3 py-2 text-xs">
                      <span className="text-foreground">
                        Dữ liệu đã thay đổi ở phiên khác. Nội dung bạn nhập vẫn được giữ lại.
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        isDisabled={isReloadingLatest}
                        onClick={() => void handleReloadLatest()}
                      >
                        {isReloadingLatest ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <RefreshCw data-icon="inline-start" aria-hidden="true" />
                        )}
                        Tải bản mới nhất
                      </Button>
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      isDisabled={isSaving}
                      onClick={() => {
                        setFormError(null);
                        setCancelling((value) => !value);
                      }}
                    >
                      {cancelling ? 'Quay lại' : 'Hủy yêu cầu'}
                    </Button>
                    <Button type="submit" size="sm" isDisabled={isSaving}>
                      {isSaving && <Spinner data-icon="inline-start" />}
                      {cancelling ? 'Xác nhận hủy' : isProcessing ? 'Hoàn tất' : 'Xử lý'}
                    </Button>
                  </div>
                </form>
              )}
            </section>
          </div>
        </SheetContent>
      </Sheet>

      <EvidencePreviewDialog
        item={previewAttachment}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPreviewAttachment(null);
        }}
      />
    </>
  );
}
