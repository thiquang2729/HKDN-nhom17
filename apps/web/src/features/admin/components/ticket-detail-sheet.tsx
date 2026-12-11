import * as React from 'react';
import {
  ClipboardList,
  Film,
  History,
  Paperclip,
  RefreshCw,
  Send,
  Star,
  Wrench,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  TicketCostAllocation,
  TicketPriority,
} from '@/features/admin/data/sample-portal-data';
import {
  formatTicketWorkLogNote,
  formatVnd,
  formatVndInWords,
} from '@/features/admin/lib/format';
import {
  addTicketWorkLogApi,
  fetchTicketByIdApi,
  isTicketConflictError,
  updateTicketApi,
  type AdminTicketAssignee,
  type AdminTicketItem,
  type AdminTicketStatus,
  type OperatorTicketStatus,
} from '@/features/admin/lib/tickets-api';
import { cn } from '@/lib/utils';

interface TicketDetailSheetProps {
  ticket: AdminTicketItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignees: AdminTicketAssignee[];
  onUpdated: (ticket: AdminTicketItem, message: string) => void;
}

export const TICKET_STATUS_META: Record<AdminTicketStatus, { label: string; tone: StatusTone }> = {
  new: { label: 'Mới tiếp nhận', tone: 'expiring' },
  assigned: { label: 'Đã phân công', tone: 'reserved' },
  in_progress: { label: 'Đang xử lý', tone: 'maintenance' },
  awaiting_acceptance: { label: 'Chờ nghiệm thu', tone: 'occupied' },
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

const OPERATOR_STATUS_STEPS: readonly { value: OperatorTicketStatus; label: string }[] = [
  { value: 'new', label: 'Mới' },
  { value: 'assigned', label: 'Phân công' },
  { value: 'in_progress', label: 'Đang xử lý' },
  { value: 'awaiting_acceptance', label: 'Chờ nghiệm thu' },
  { value: 'cancelled', label: 'Hủy' },
];

const ALLOWED_OPERATOR_TRANSITIONS: Record<AdminTicketStatus, readonly OperatorTicketStatus[]> = {
  new: ['new', 'assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  reopened: ['assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  assigned: ['assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  in_progress: ['assigned', 'in_progress', 'awaiting_acceptance', 'cancelled'],
  awaiting_acceptance: ['in_progress', 'awaiting_acceptance', 'cancelled'],
  completed: [],
  cancelled: [],
};

const COST_ALLOCATION_OPTIONS: readonly { value: TicketCostAllocation; label: string }[] = [
  { value: 'none', label: 'Không phát sinh' },
  { value: 'expense', label: 'Chi tòa nhà' },
  { value: 'surcharge', label: 'Phụ thu cư dân' },
];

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
  const [activeTab, setActiveTab] = React.useState('overview');
  const [previewAttachment, setPreviewAttachment] =
    React.useState<PreviewEvidenceItem | null>(null);

  const [status, setStatus] = React.useState<OperatorTicketStatus>('new');
  const [assigneeId, setAssigneeId] = React.useState<string>('');
  const [externalContractorNote, setExternalContractorNote] = React.useState('');
  const [costAllocation, setCostAllocation] = React.useState<TicketCostAllocation>('none');
  const [costVndInput, setCostVndInput] = React.useState('0');
  const [workLogNote, setWorkLogNote] = React.useState('');
  const [cancelledReason, setCancelledReason] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [hasConflict, setHasConflict] = React.useState(false);
  const [isReloadingLatest, setIsReloadingLatest] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const [quickLogNote, setQuickLogNote] = React.useState('');
  const [quickLogError, setQuickLogError] = React.useState<string | null>(null);
  const [isAddingLog, setIsAddingLog] = React.useState(false);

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
      setQuickLogError(null);
      return;
    }

    setActiveTab('overview');
    setPreviewAttachment(null);
    setStatus(
      ticket.status === 'completed' || ticket.status === 'reopened'
        ? 'in_progress'
        : ticket.status,
    );
    setAssigneeId(ticket.assigneeId ?? '');
    setExternalContractorNote(ticket.externalContractorNote ?? '');
    setCostAllocation(ticket.costAllocation);
    setCostVndInput(String(ticket.costVnd));
    setWorkLogNote('');
    setCancelledReason(ticket.cancelledReason ?? '');
    setFormError(null);
    setHasConflict(false);
    setIsReloadingLatest(false);
    setIsSaving(false);
    setQuickLogNote('');
    setQuickLogError(null);
    setIsAddingLog(false);
  }, [open, ticket]);

  if (!ticket) {
    return null;
  }

  const statusMeta = TICKET_STATUS_META[ticket.status];
  const priorityMeta = TICKET_PRIORITY_META[ticket.priority];
  const isTerminal = ticket.status === 'completed' || ticket.status === 'cancelled';
  const allowedNextStatuses = ALLOWED_OPERATOR_TRANSITIONS[ticket.status];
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

    if (status === 'cancelled' && cancelledReason.trim().length < 3) {
      setFormError('Vui lòng nhập lý do hủy yêu cầu (tối thiểu 3 ký tự).');
      return;
    }

    const hasHandler = Boolean(assigneeId || externalContractorNote.trim());
    const effectiveStatus: OperatorTicketStatus =
      status === 'new' && hasHandler ? 'assigned' : status;

    if (
      (effectiveStatus === 'assigned' ||
        effectiveStatus === 'in_progress' ||
        effectiveStatus === 'awaiting_acceptance') &&
      !hasHandler
    ) {
      setFormError('Vui lòng chọn người phụ trách hoặc nhập thông tin thợ ngoài trước khi lưu.');
      return;
    }

    const parsedCost =
      costAllocation === 'none' ? 0 : Number(costVndInput.replace(/[^\d]/g, '') || '0');
    const costChanged =
      !isCostLocked &&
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

  const handleAddQuickLog = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuickLogError(null);
    setHasConflict(false);

    if (quickLogNote.trim().length < 2) {
      setQuickLogError('Vui lòng nhập nội dung ghi chú (tối thiểu 2 ký tự).');
      return;
    }

    setIsAddingLog(true);
    try {
      const updated = await addTicketWorkLogApi(ticket.id, {
        expectedVersion: ticket.version,
        note: quickLogNote.trim(),
      });
      setQuickLogNote('');
      onUpdated(updated, `Đã ghi nhận nhật ký công việc cho ${updated.ticketNumber}.`);
    } catch (err) {
      if (isTicketConflictError(err)) {
        setHasConflict(true);
      }
      setQuickLogError(err instanceof Error ? err.message : 'Không thể ghi nhật ký công việc.');
    } finally {
      setIsAddingLog(false);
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

            {ticket.status === 'awaiting_acceptance' && (
              <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                Đang chờ cư dân xác nhận nghiệm thu trên Cổng cư dân. Quản trị không tự đánh dấu hoàn tất thay cư dân.
              </div>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="w-full justify-start">
                <TabsTrigger value="overview" className="gap-1.5 text-xs">
                  <ClipboardList className="size-3.5" aria-hidden="true" />
                  Chi tiết
                </TabsTrigger>
                <TabsTrigger value="dispatch" className="gap-1.5 text-xs">
                  <Wrench className="size-3.5" aria-hidden="true" />
                  Xử lý &amp; chi phí
                </TabsTrigger>
                <TabsTrigger value="logs" className="gap-1.5 text-xs">
                  <History className="size-3.5" aria-hidden="true" />
                  Nhật ký ({ticket.workLogs.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-4 space-y-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-b border-border pb-4 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Danh mục</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{ticket.category}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Phụ trách</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {ticket.assigneeName ?? 'Chưa phân công'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Chi phí sửa chữa</dt>
                    <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                      {ticket.status !== 'cancelled' && ticket.costVnd > 0 ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span>{formatVnd(ticket.costVnd)}</span>
                            <Badge variant="outline">
                              {ticket.costAllocation === 'expense'
                                ? 'Chi tòa nhà'
                                : ticket.surchargeStatus === 'billed'
                                  ? 'Phụ thu · Đã lập HĐ'
                                  : 'Phụ thu · Chờ lập HĐ'}
                            </Badge>
                          </span>
                          {formatVndInWords(ticket.costVnd) && (
                            <p className="text-[11px] font-normal text-muted-foreground">
                              Bằng chữ: {formatVndInWords(ticket.costVnd)}
                            </p>
                          )}
                        </div>
                      ) : (
                        'Chưa phát sinh'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Cập nhật gần nhất</dt>
                    <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                      {ticket.updatedAt}
                    </dd>
                  </div>
                  {ticket.externalContractorNote && (
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">Thợ ngoài phối hợp</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {ticket.externalContractorNote}
                      </dd>
                    </div>
                  )}
                </dl>

                <div>
                  <div className="text-xs font-medium text-muted-foreground">Mô tả sự cố</div>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">
                    {ticket.description}
                  </p>
                </div>

                {ticket.status === 'completed' && (
                  <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">Nghiệm thu của cư dân</span>
                      {ticket.rating !== null && (
                        <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                          <Star className="size-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                          {ticket.rating}/5 sao
                        </span>
                      )}
                    </div>
                    {ticket.acceptanceNote && (
                      <p className="text-muted-foreground">{ticket.acceptanceNote}</p>
                    )}
                  </div>
                )}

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
              </TabsContent>

              <TabsContent value="dispatch" className="mt-4">
                {isTerminal ? (
                  <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                    {ticket.status === 'completed'
                      ? 'Yêu cầu này đã được cư dân nghiệm thu hoàn tất nên không thể thay đổi trạng thái hoặc chi phí.'
                      : 'Yêu cầu này đã bị hủy nên không thể cập nhật thêm.'}
                  </div>
                ) : (
                  <form onSubmit={handleSaveDispatch} className="space-y-4">
                    <Field>
                      <FieldLabel>Trạng thái xử lý</FieldLabel>
                      <div
                        role="group"
                        aria-label="Chọn trạng thái xử lý"
                        className="grid grid-cols-2 gap-1 rounded-md border border-border bg-muted/60 p-0.5 sm:grid-cols-5"
                      >
                        {OPERATOR_STATUS_STEPS.map((step) => {
                          const hasHandlerSelected = Boolean(
                            assigneeId || externalContractorNote.trim(),
                          );
                          const isAllowed =
                            allowedNextStatuses.includes(step.value) &&
                            !(step.value === 'new' && hasHandlerSelected);
                          const selected = status === step.value;
                          return (
                            <button
                              key={step.value}
                              type="button"
                              disabled={isSaving || !isAllowed}
                              aria-pressed={selected}
                              onClick={() => setStatus(step.value)}
                              className={cn(
                                'rounded-[5px] px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40',
                                selected
                                  ? step.value === 'cancelled'
                                    ? 'bg-card text-[var(--status-overdue)] shadow-xs'
                                    : 'bg-card text-foreground shadow-xs'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              {step.label}
                            </button>
                          );
                        })}
                      </div>
                    </Field>

                    {status === 'cancelled' && (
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
                        onChange={(event) => {
                          const nextVal = event.target.value;
                          setAssigneeId(nextVal);
                          if (nextVal && status === 'new') {
                            setStatus('assigned');
                          }
                        }}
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
                        onChange={(event) => {
                          const nextVal = event.target.value;
                          setExternalContractorNote(nextVal);
                          if (nextVal.trim() && status === 'new') {
                            setStatus('assigned');
                          }
                        }}
                        placeholder="Tên đơn vị / SĐT thợ thuê ngoài"
                        disabled={isSaving}
                      />
                    </Field>

                    <div className="space-y-3 border-t border-border pt-4">
                      <Field>
                        <FieldLabel>Phân bổ chi phí</FieldLabel>
                        <div
                          role="group"
                          aria-label="Chọn loại phân bổ chi phí"
                          className="grid grid-cols-3 rounded-md border border-border bg-muted/60 p-0.5"
                        >
                          {COST_ALLOCATION_OPTIONS.map((option) => {
                            const selected = costAllocation === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                disabled={isSaving || isCostLocked}
                                aria-pressed={selected}
                                onClick={() => setCostAllocation(option.value)}
                                className={cn(
                                  'rounded-[5px] px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                                  selected
                                    ? 'bg-card text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                                )}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                        {isCostLocked ? (
                          <FieldDescription>
                            Phụ thu đã đưa vào hóa đơn nên không thể chỉnh sửa trực tiếp.
                          </FieldDescription>
                        ) : ticket.costAllocation === 'expense' &&
                          ticket.costVnd > 0 &&
                          (costAllocation !== 'expense' ||
                            Number(costVndInput || 0) !== ticket.costVnd) ? (
                          <FieldDescription>
                            Hệ thống sẽ tự động lập bút toán bù trừ (append-only) cho khoản chi cũ trên sổ quỹ.
                          </FieldDescription>
                        ) : costAllocation === 'expense' ? (
                          <FieldDescription>
                            Tự động ghi phiếu chi sửa chữa vào sổ quỹ tòa nhà khi lưu.
                          </FieldDescription>
                        ) : costAllocation === 'surcharge' ? (
                          <FieldDescription>
                            Gắn phụ thu chưa lập hóa đơn vào hợp đồng phòng, không sửa hóa đơn cũ.
                          </FieldDescription>
                        ) : null}
                      </Field>

                      {costAllocation !== 'none' && (
                        <Field>
                          <FieldLabel htmlFor="detail-cost">Số tiền (VNĐ)</FieldLabel>
                          <Input
                            id="detail-cost"
                            type="number"
                            min={0}
                            step={1000}
                            value={costVndInput}
                            onChange={(event) => setCostVndInput(event.target.value)}
                            disabled={isSaving || isCostLocked}
                            className="tabular-nums"
                          />
                          {(() => {
                            const trimmed = costVndInput.trim();
                            if (!trimmed) return null;
                            const amount = Number(trimmed);
                            if (!Number.isSafeInteger(amount) || amount < 0) return null;
                            const words = formatVndInWords(amount);
                            return (
                              <FieldDescription className="space-y-0.5 tabular-nums">
                                <span className="block font-medium text-foreground">
                                  {formatVnd(amount)}
                                </span>
                                {words && (
                                  <span className="block text-muted-foreground">
                                    Bằng chữ: {words}
                                  </span>
                                )}
                              </FieldDescription>
                            );
                          })()}
                        </Field>
                      )}
                    </div>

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

                    <div className="flex justify-end gap-2 pt-1">
                      <Button type="submit" size="sm" isDisabled={isSaving}>
                        {isSaving && <Spinner data-icon="inline-start" />}
                        Lưu cập nhật
                      </Button>
                    </div>
                  </form>
                )}
              </TabsContent>

              <TabsContent value="logs" className="mt-4 space-y-4">
                <ol className="space-y-3 border-l border-border pl-4">
                  {ticket.workLogs.map((log) => (
                    <li key={log.id} className="relative text-xs">
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 -left-[21px] size-2 rounded-full border border-border bg-card"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{log.actorName}</span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {log.createdAt}
                        </span>
                      </div>
                      <p className="mt-0.5 leading-relaxed text-muted-foreground">
                        {formatTicketWorkLogNote(log.note)}
                      </p>
                    </li>
                  ))}
                </ol>

                {!isTerminal && (
                  <form onSubmit={handleAddQuickLog} className="space-y-2 border-t border-border pt-4">
                    <Field>
                      <FieldLabel htmlFor="quick-worklog">Thêm ghi chú công việc</FieldLabel>
                      <div className="flex gap-2">
                        <Input
                          id="quick-worklog"
                          value={quickLogNote}
                          onChange={(event) => setQuickLogNote(event.target.value)}
                          placeholder="Ví dụ: Đã hẹn thợ 14:00 kiểm tra lại ống thoát nước..."
                          disabled={isAddingLog}
                          className="h-8 text-xs"
                        />
                        <Button type="submit" size="sm" variant="outline" isDisabled={isAddingLog}>
                          {isAddingLog ? (
                            <Spinner data-icon="inline-start" />
                          ) : (
                            <Send className="size-3.5" aria-hidden="true" />
                          )}
                          Ghi
                        </Button>
                      </div>
                    </Field>
                    {quickLogError && <FieldError>{quickLogError}</FieldError>}
                    {hasConflict && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--status-overdue)]/30 bg-[var(--status-overdue)]/5 px-3 py-2 text-xs">
                        <span className="text-foreground">
                          Phiên bản yêu cầu đã thay đổi.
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
                  </form>
                )}
              </TabsContent>
            </Tabs>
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
