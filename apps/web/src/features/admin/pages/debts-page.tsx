import * as React from 'react';
import {
  Bell,
  Eye,
  HandCoins,
  MoreHorizontal,
  Search,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { InlineActionFeedback } from '@/features/admin/components/inline-action-feedback';
import { InvoiceDetailSheet } from '@/features/admin/components/invoice-detail-sheet';
import { ManualPaymentDialog } from '@/features/admin/components/manual-payment-dialog';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import {
  FACILITY_SUMMARY,
  type InvoiceSampleItem,
} from '@/features/admin/data/sample-portal-data';
import { formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type DebtFilter = 'all' | 'overdue' | 'partially_paid' | 'issued';

const STATUS_PRIORITY: Record<InvoiceSampleItem['status'], number> = {
  overdue: 0,
  partially_paid: 1,
  issued: 2,
  paid: 3,
};

export function DebtsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const { invoices, totalOutstandingVnd } = useAdminSampleStore();

  const [filter, setFilter] = React.useState<DebtFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [detailInvoiceId, setDetailInvoiceId] = React.useState<string | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);
  const [reminderTargetInvoice, setReminderTargetInvoice] =
    React.useState<InvoiceSampleItem | null>(null);
  const [reminderDialogOpen, setReminderDialogOpen] = React.useState(false);
  const [reminderReason, setReminderReason] = React.useState('');
  const [reminderError, setReminderError] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

  const debtItems = React.useMemo(
    () =>
      invoices
        .filter((invoice) => invoice.outstandingVnd > 0)
        .sort((a, b) => {
          const priorityDiff =
            STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
          if (priorityDiff !== 0) {
            return priorityDiff;
          }
          if (a.overdueDays !== b.overdueDays) {
            return b.overdueDays - a.overdueDays;
          }
          return b.outstandingVnd - a.outstandingVnd;
        }),
    [invoices],
  );

  const overdueItems = React.useMemo(
    () => debtItems.filter((invoice) => invoice.status === 'overdue'),
    [debtItems],
  );
  const partialItems = React.useMemo(
    () => debtItems.filter((invoice) => invoice.status === 'partially_paid'),
    [debtItems],
  );
  const issuedItems = React.useMemo(
    () => debtItems.filter((invoice) => invoice.status === 'issued'),
    [debtItems],
  );

  const overdueTotalVnd = React.useMemo(
    () => overdueItems.reduce((sum, item) => sum + item.outstandingVnd, 0),
    [overdueItems],
  );
  const partialRemainingVnd = React.useMemo(
    () => partialItems.reduce((sum, item) => sum + item.outstandingVnd, 0),
    [partialItems],
  );
  const pendingExcessCount = React.useMemo(
    () =>
      invoices.reduce(
        (count, invoice) =>
          count +
          invoice.payments.filter(
            (payment) => payment.excessVnd > 0 && !payment.excessResolved,
          ).length,
        0,
      ),
    [invoices],
  );

  const filteredItems = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return debtItems.filter((item) => {
      if (filter !== 'all' && item.status !== filter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        item.invoiceNumber.toLowerCase().includes(query) ||
        item.roomCode.toLowerCase().includes(query) ||
        item.primaryPayer.toLowerCase().includes(query)
      );
    });
  }, [debtItems, filter, searchQuery]);

  const detailInvoice = React.useMemo(
    () => invoices.find((item) => item.id === detailInvoiceId) ?? null,
    [invoices, detailInvoiceId],
  );
  const paymentInvoice = React.useMemo(
    () => invoices.find((item) => item.id === paymentInvoiceId) ?? null,
    [invoices, paymentInvoiceId],
  );

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedDebtItems,
    setPage,
  } = usePagination(filteredItems, 6);

  const filterOptions: readonly { value: DebtFilter; label: string; count: number }[] = [
    { value: 'all', label: 'Tất cả', count: debtItems.length },
    { value: 'overdue', label: 'Quá hạn', count: overdueItems.length },
    { value: 'partially_paid', label: 'Thu một phần', count: partialItems.length },
    { value: 'issued', label: 'Chờ thu', count: issuedItems.length },
  ];

  const openReminderDialog = (targetInvoice: InvoiceSampleItem | null) => {
    setReminderTargetInvoice(targetInvoice);
    setReminderError(null);
    setReminderReason(
      targetInvoice
        ? targetInvoice.status === 'overdue'
          ? `Nhắc thanh toán hóa đơn ${targetInvoice.invoiceNumber} (${targetInvoice.roomCode}) đã quá hạn ${targetInvoice.overdueDays} ngày.`
          : `Nhắc lịch thanh toán hóa đơn ${targetInvoice.invoiceNumber} (${targetInvoice.roomCode}), hạn ${targetInvoice.dueOn}.`
        : overdueItems.length > 0
          ? `Nhắc nợ ${overdueItems.length} hóa đơn quá hạn trong ${FACILITY_SUMMARY.periodLabel}.`
          : `Nhắc thanh toán ${debtItems.length} hóa đơn còn nợ trong ${FACILITY_SUMMARY.periodLabel}.`,
    );
    setReminderDialogOpen(true);
  };

  const handleSubmitReminder = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = reminderReason.trim();
    if (trimmed.length < 5) {
      setReminderError('Lý do gửi nhắc nợ cần tối thiểu 5 ký tự.');
      return;
    }

    const targetLabel = reminderTargetInvoice
      ? `${reminderTargetInvoice.invoiceNumber} (${reminderTargetInvoice.roomCode} · ${reminderTargetInvoice.primaryPayer})`
      : `${overdueItems.length > 0 ? overdueItems.length : debtItems.length} hóa đơn đang cần nhắc nợ`;

    setFeedbackMessage(
      `Đã tạo tác vụ gửi nhắc nợ cho ${targetLabel} (gắn về hóa đơn gốc): "${trimmed}".`,
    );
    setReminderDialogOpen(false);
    setReminderTargetInvoice(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Công nợ & theo dõi quá hạn · {FACILITY_SUMMARY.periodLabel}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ưu tiên theo dõi hóa đơn quá hạn, đối soát phân bổ thanh toán về đúng hóa đơn gốc và gửi nhắc nợ.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          isDisabled={debtItems.length === 0}
          onClick={() => openReminderDialog(null)}
        >
          <Bell data-icon="inline-start" aria-hidden="true" />
          {overdueItems.length > 0
            ? `Nhắc nợ quá hạn (${overdueItems.length})`
            : 'Gửi nhắc nợ'}
        </Button>
      </div>

      <SampleDataNotice context="B09 / FR.02.3.1 · Công nợ & nhắc nợ" />

      <InlineActionFeedback
        message={feedbackMessage}
        onDismiss={() => setFeedbackMessage(null)}
      />

      {role === 'admin' ? (
        <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Tổng công nợ tồn đọng</div>
            <div
              className={cn(
                'mt-1 text-xl font-semibold tabular-nums',
                totalOutstandingVnd > 0
                  ? 'text-[var(--status-overdue)]'
                  : 'text-foreground',
              )}
            >
              {formatVnd(totalOutstandingVnd)}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {debtItems.length} hóa đơn chưa thu đủ
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Nợ quá hạn thanh toán</div>
            <div
              className={cn(
                'mt-1 text-xl font-semibold tabular-nums',
                overdueItems.length > 0
                  ? 'text-[var(--status-overdue)]'
                  : 'text-foreground',
              )}
            >
              {formatVnd(overdueTotalVnd)}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {overdueItems.length} hóa đơn cần ưu tiên xử lý
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Đã thu một phần</div>
            <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {partialItems.length} hóa đơn
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              Còn phải thu {formatVnd(partialRemainingVnd)}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Thu thừa chờ xử lý</div>
            <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {pendingExcessCount} giao dịch
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {pendingExcessCount > 0
                ? 'Cần Admin đối soát xử lý thủ công'
                : 'Không có ngoại lệ tiền thừa tồn đọng'}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Hóa đơn còn nợ</div>
            <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {debtItems.length} hóa đơn
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Theo dõi phân bổ thu tiền về từng hóa đơn gốc
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Hóa đơn quá hạn</div>
            <div
              className={cn(
                'mt-1 text-xl font-semibold tabular-nums',
                overdueItems.length > 0
                  ? 'text-[var(--status-overdue)]'
                  : 'text-foreground',
              )}
            >
              {overdueItems.length} hóa đơn
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Ưu tiên nhắc nợ và kiểm tra biên lai thu
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Thanh toán một phần</div>
            <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {partialItems.length} hóa đơn
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Đang chờ ghi nhận thêm phần tiền còn thiếu
            </div>
          </div>
        </div>
      )}

      <Card className="gap-0 py-0 shadow-none">
        <CardHeader className="gap-4 border-b border-border py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-base">Danh sách hóa đơn còn phải thu</CardTitle>
              <CardDescription>
                Hóa đơn quá hạn được ưu tiên lên đầu. Mọi khoản thu đều gạch nợ trực tiếp về hóa đơn gốc.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-56">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm phòng, số HĐ, người trả..."
                  aria-label="Tìm kiếm công nợ theo phòng, số hóa đơn hoặc người trả"
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div
                role="group"
                aria-label="Lọc trạng thái công nợ"
                className="inline-flex h-8 flex-wrap items-center rounded-md border border-border bg-muted/60 p-0.5"
              >
                {filterOptions.map((option) => {
                  const selected = filter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setFilter(option.value);
                        setPage(1);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <span>{option.label}</span>
                      <span
                        className={cn(
                          'tabular-nums',
                          selected ? 'text-muted-foreground' : 'text-muted-foreground/80',
                        )}
                      >
                        {option.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-0 pt-0">
          {filteredItems.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              {debtItems.length === 0
                ? 'Không còn hóa đơn nào có công nợ tồn đọng.'
                : 'Không tìm thấy hóa đơn công nợ phù hợp với bộ lọc hoặc từ khóa hiện tại.'}
            </div>
          ) : (
            <>
              <Table aria-label="Bảng theo dõi công nợ hóa đơn">
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-5">Hóa đơn gốc</TableHead>
                    <TableHead>Phòng & Người trả</TableHead>
                    <TableHead>Hạn thanh toán</TableHead>
                    <TableHead>Tình trạng</TableHead>
                    <TableHead>Tiến độ phân bổ</TableHead>
                    <TableHead className="text-right">Còn nợ</TableHead>
                    <TableHead className="px-5 text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedDebtItems.map((item) => {
                    const tone: StatusTone =
                      item.status === 'overdue'
                        ? 'overdue'
                        : item.status === 'partially_paid'
                          ? 'expiring'
                          : 'neutral';
                    const statusLabel =
                      item.status === 'overdue'
                        ? `Quá hạn ${item.overdueDays} ngày`
                        : item.status === 'partially_paid'
                          ? 'Thu một phần'
                          : 'Chưa quá hạn';
                    const paidRatioPercent =
                      item.currentTotalVnd > 0
                        ? Math.min(
                            100,
                            Math.round((item.paidVnd / item.currentTotalVnd) * 100),
                          )
                        : 0;
                    const hasPendingExcess = item.payments.some(
                      (p) => p.excessVnd > 0 && !p.excessResolved,
                    );

                    return (
                      <TableRow key={item.id}>
                        <TableCell className="px-5 py-3.5 align-top">
                          <button
                            type="button"
                            onClick={() => setDetailInvoiceId(item.id)}
                            className="font-mono text-xs font-semibold text-primary hover:underline focus-visible:underline focus-visible:outline-none"
                          >
                            {item.invoiceNumber}
                          </button>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {item.periodLabel}
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 align-top">
                          <div className="font-medium text-foreground tabular-nums">
                            {item.roomCode}
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {item.primaryPayer}
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 align-top text-muted-foreground tabular-nums">
                          {item.dueOn}
                        </TableCell>
                        <TableCell className="py-3.5 align-top">
                          <StatusIndicator label={statusLabel} tone={tone} />
                          {hasPendingExcess && (
                            <div className="mt-0.5 text-xs text-[var(--status-attention)]">
                              Có thu thừa chờ xử lý
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 align-top">
                          <div className="w-36 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                              <span className="font-medium text-foreground">
                                {formatVnd(item.paidVnd)}
                              </span>
                              <span className="text-muted-foreground">
                                / {formatVnd(item.currentTotalVnd)}
                              </span>
                            </div>
                            <Progress
                              value={paidRatioPercent}
                              aria-label={`Tỷ lệ đã thu hóa đơn ${item.invoiceNumber}: ${paidRatioPercent}%`}
                              indicatorClassName={
                                paidRatioPercent > 0
                                  ? 'bg-[var(--status-occupied)]'
                                  : 'bg-muted-foreground/30'
                              }
                            />
                          </div>
                        </TableCell>
                        <TableCell
                          className={cn(
                            'py-3.5 text-right align-top font-semibold tabular-nums',
                            item.status === 'overdue'
                              ? 'text-[var(--status-overdue)]'
                              : 'text-foreground',
                          )}
                        >
                          {formatVnd(item.outstandingVnd)}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => setPaymentInvoiceId(item.id)}
                            >
                              <HandCoins data-icon="inline-start" aria-hidden="true" />
                              Thu tiền
                            </Button>
                            <DropdownMenuTrigger>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Thao tác công nợ ${item.invoiceNumber}`}
                              >
                                <MoreHorizontal aria-hidden="true" />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuGroup>
                                  <DropdownMenuLabel>
                                    {item.invoiceNumber} · {item.roomCode}
                                  </DropdownMenuLabel>
                                  <DropdownMenuItem
                                    textValue="Xem hóa đơn gốc"
                                    onAction={() => setDetailInvoiceId(item.id)}
                                  >
                                    <Eye />
                                    Xem hóa đơn gốc
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    textValue="Ghi nhận thu tiền"
                                    onAction={() => setPaymentInvoiceId(item.id)}
                                  >
                                    <HandCoins />
                                    Ghi nhận thu tiền
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuGroup>
                                  <DropdownMenuItem
                                    textValue="Gửi nhắc nợ phòng này"
                                    onAction={() => openReminderDialog(item)}
                                  >
                                    <Bell />
                                    Gửi nhắc nợ phòng này
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                              </DropdownMenu>
                            </DropdownMenuTrigger>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className="border-t border-border px-5 py-3">
                <TablePagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  itemLabel="công nợ"
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <InvoiceDetailSheet
        invoice={detailInvoice}
        open={detailInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setDetailInvoiceId(null);
        }}
        role={role}
        onRequestPayment={(inv) => setPaymentInvoiceId(inv.id)}
      />

      <ManualPaymentDialog
        invoice={paymentInvoice}
        open={paymentInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentInvoiceId(null);
        }}
        role={role}
        onRecorded={(_updated, msg) => setFeedbackMessage(msg)}
      />

      <Dialog
        open={reminderDialogOpen}
        onOpenChange={(open) => {
          setReminderDialogOpen(open);
          if (!open) setReminderTargetInvoice(null);
        }}
        className="max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>
            {reminderTargetInvoice
              ? `Gửi nhắc nợ · ${reminderTargetInvoice.roomCode}`
              : 'Gửi nhắc nợ công nợ hiện hành'}
          </DialogTitle>
          <DialogDescription>
            Gửi thông báo nhắc thanh toán gắn về đúng hóa đơn gốc (FR.02.3.1 · POST /api/v2/debts/reminders).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmitReminder} className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            {reminderTargetInvoice ? (
              <span>
                Hóa đơn{' '}
                <strong className="font-mono text-foreground">
                  {reminderTargetInvoice.invoiceNumber}
                </strong>{' '}
                · Người trả:{' '}
                <strong className="text-foreground">
                  {reminderTargetInvoice.primaryPayer}
                </strong>{' '}
                · Còn nợ:{' '}
                <strong className="text-[var(--status-overdue)] tabular-nums">
                  {formatVnd(reminderTargetInvoice.outstandingVnd)}
                </strong>
              </span>
            ) : (
              <span>
                Đối tượng nhận:{' '}
                <strong className="text-foreground">
                  {overdueItems.length > 0
                    ? `${overdueItems.length} phòng có hóa đơn quá hạn`
                    : `${debtItems.length} phòng có hóa đơn còn nợ`}
                </strong>
                .
              </span>
            )}
          </div>

          <Field>
            <FieldLabel htmlFor="debt-reminder-reason">
              Nội dung / lý do nhắc nợ *
            </FieldLabel>
            <Textarea
              id="debt-reminder-reason"
              rows={3}
              value={reminderReason}
              onChange={(event) => {
                setReminderReason(event.target.value);
                setReminderError(null);
              }}
              placeholder="Ví dụ: Nhắc thanh toán hóa đơn kỳ T10/2026 đã đến hạn..."
              required
            />
            <FieldDescription>
              Thông báo chỉ gửi tới cư dân của hợp đồng liên quan, không thay đổi gốc phải thu.
            </FieldDescription>
            {reminderError && <FieldError>{reminderError}</FieldError>}
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReminderDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit">
              <Bell data-icon="inline-start" aria-hidden="true" />
              Xác nhận gửi nhắc nợ
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
