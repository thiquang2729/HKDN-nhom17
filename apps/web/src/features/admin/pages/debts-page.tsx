import * as React from 'react';
import {
  Bell,
  Eye,
  HandCoins,
  Mail,
  MoreHorizontal,
  RefreshCw,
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
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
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
import {
  fetchInvoiceByIdApi,
  mapApiInvoiceToUi,
  resolvePaymentExcessApi,
} from '@/features/admin/lib/billing-api';
import {
  fetchDebtsApi,
  fetchPaymentExceptionsApi,
  formatReminderDateTime,
  mapApiDebtToInvoiceItem,
  sendDebtRemindersApi,
  type ApiDebtItem,
  type ApiDebtSummary,
  type ApiPaymentExceptionItem,
  type DebtReminderChannel,
} from '@/features/admin/lib/debts-api';
import { formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';
import { useOptionalPortalSession } from '@/ported/admin/components/auth/PortalSessionGate';

type DebtFilter = 'all' | 'overdue' | 'partially_paid' | 'issued';

const STATUS_PRIORITY: Record<InvoiceSampleItem['status'], number> = {
  overdue: 0,
  partially_paid: 1,
  issued: 2,
  paid: 3,
  void: 4,
};

export function DebtsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const sessionUser = useOptionalPortalSession();
  const liveMode = Boolean(sessionUser);

  const { invoices: sampleInvoices, totalOutstandingVnd: sampleTotalOutstandingVnd } =
    useAdminSampleStore();

  const [apiDebts, setApiDebts] = React.useState<ApiDebtItem[]>([]);
  const [apiSummary, setApiSummary] = React.useState<ApiDebtSummary | null>(null);
  const [pendingExceptions, setPendingExceptions] = React.useState<ApiPaymentExceptionItem[]>([]);
  const [excessNoteMap, setExcessNoteMap] = React.useState<Record<string, string>>({});
  const [resolvingPaymentId, setResolvingPaymentId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(liveMode);

  const [filter, setFilter] = React.useState<DebtFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [detailInvoiceId, setDetailInvoiceId] = React.useState<string | null>(null);
  const [liveDetailInvoice, setLiveDetailInvoice] = React.useState<InvoiceSampleItem | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);

  const [reminderTargetInvoice, setReminderTargetInvoice] =
    React.useState<InvoiceSampleItem | null>(null);
  const [reminderDialogOpen, setReminderDialogOpen] = React.useState(false);
  const [reminderChannel, setReminderChannel] = React.useState<DebtReminderChannel>('in_app');
  const [reminderReason, setReminderReason] = React.useState('');
  const [reminderError, setReminderError] = React.useState<string | null>(null);
  const [sendingReminder, setSendingReminder] = React.useState(false);
  const reminderIdempotencyRef = React.useRef<string>('');

  const loadLiveDebts = React.useCallback(async () => {
    if (!liveMode) return;
    setLoading(true);
    try {
      const [res, exceptionsRes] = await Promise.all([
        fetchDebtsApi(),
        role === 'admin'
          ? fetchPaymentExceptionsApi('false').catch(() => null)
          : Promise.resolve(null),
      ]);
      setApiDebts(res.items);
      setApiSummary(res.summary);
      setPendingExceptions(exceptionsRes?.items ?? []);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không tải được dữ liệu công nợ',
        description:
          err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối máy chủ API.',
      });
    } finally {
      setLoading(false);
    }
  }, [liveMode, role]);

  React.useEffect(() => {
    void loadLiveDebts();
  }, [loadLiveDebts]);

  const openLiveInvoiceDetail = React.useCallback(
    async (invoiceId: string) => {
      if (!liveMode) {
        setDetailInvoiceId(invoiceId);
        return;
      }
      setDetailInvoiceId(invoiceId);
      try {
        const full = await fetchInvoiceByIdApi(invoiceId);
        setLiveDetailInvoice(mapApiInvoiceToUi(full));
      } catch (err) {
        setDetailInvoiceId(null);
        setLiveDetailInvoice(null);
        toast.add({
          type: 'error',
          title: 'Không tải được chi tiết hóa đơn gốc',
          description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
        });
      }
    },
    [liveMode],
  );

  const debtItems = React.useMemo(() => {
    if (liveMode) {
      return apiDebts.map(mapApiDebtToInvoiceItem);
    }
    return sampleInvoices
      .filter((invoice) => invoice.status !== 'void' && invoice.outstandingVnd > 0)
      .sort((a, b) => {
        const priorityDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
        if (priorityDiff !== 0) return priorityDiff;
        if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays;
        return b.outstandingVnd - a.outstandingVnd;
      });
  }, [liveMode, apiDebts, sampleInvoices]);

  const apiDebtById = React.useMemo(
    () => new Map(apiDebts.map((item) => [item.invoiceId, item])),
    [apiDebts],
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

  const totalOutstandingVnd = liveMode
    ? apiSummary?.totalOutstandingVnd ?? 0
    : sampleTotalOutstandingVnd;
  const overdueTotalVnd = liveMode
    ? apiSummary?.totalOverdueVnd ?? 0
    : overdueItems.reduce((sum, item) => sum + item.outstandingVnd, 0);
  const partialRemainingVnd = liveMode
    ? apiSummary?.partialRemainingVnd ?? 0
    : partialItems.reduce((sum, item) => sum + item.outstandingVnd, 0);
  const pendingExcessCount = liveMode
    ? apiSummary?.pendingExcessCount ?? 0
    : sampleInvoices.reduce(
        (count, invoice) =>
          count +
          invoice.payments.filter(
            (payment) => payment.excessVnd > 0 && !payment.excessResolved,
          ).length,
        0,
      );

  const filteredItems = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return debtItems.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!query) return true;
      return (
        item.invoiceNumber.toLowerCase().includes(query) ||
        item.roomCode.toLowerCase().includes(query) ||
        item.primaryPayer.toLowerCase().includes(query)
      );
    });
  }, [debtItems, filter, searchQuery]);

  const detailInvoice = React.useMemo(() => {
    if (!detailInvoiceId) return null;
    if (liveMode) return liveDetailInvoice;
    return sampleInvoices.find((item) => item.id === detailInvoiceId) ?? null;
  }, [liveMode, liveDetailInvoice, sampleInvoices, detailInvoiceId]);

  const paymentInvoice = React.useMemo(
    () => debtItems.find((item) => item.id === paymentInvoiceId) ?? null,
    [debtItems, paymentInvoiceId],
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
    setReminderChannel('in_app');
    setReminderError(null);
    reminderIdempotencyRef.current = `rem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setReminderReason(
      targetInvoice
        ? targetInvoice.status === 'overdue'
          ? `Nhắc thanh toán hóa đơn ${targetInvoice.invoiceNumber} (${targetInvoice.roomCode}) đã quá hạn ${targetInvoice.overdueDays} ngày.`
          : `Nhắc lịch thanh toán hóa đơn ${targetInvoice.invoiceNumber} (${targetInvoice.roomCode}), hạn ${targetInvoice.dueOn}.`
        : overdueItems.length > 0
          ? `Nhắc thanh toán ${overdueItems.length} hóa đơn quá hạn chưa hoàn tất.`
          : `Nhắc lịch thanh toán ${debtItems.length} hóa đơn còn công nợ hiện hành.`,
    );
    setReminderDialogOpen(true);
  };

  const handleSubmitReminder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = reminderReason.trim();
    if (trimmed.length < 3) {
      setReminderError('Lý do gửi nhắc nợ cần tối thiểu 3 ký tự.');
      return;
    }

    if (liveMode) {
      setSendingReminder(true);
      setReminderError(null);
      try {
        const res = await sendDebtRemindersApi(
          reminderTargetInvoice
            ? {
                invoiceId: reminderTargetInvoice.id,
                channel: reminderChannel,
                reason: trimmed,
              }
            : {
                scope: overdueItems.length > 0 ? 'overdue' : 'all_unpaid',
                channel: reminderChannel,
                reason: trimmed,
              },
          reminderIdempotencyRef.current,
        );
        toast.add({
          type: 'success',
          title: 'Đã gửi nhắc nợ',
          description: reminderTargetInvoice
            ? `Đã tạo tác vụ nhắc nợ cho ${reminderTargetInvoice.invoiceNumber} (${reminderTargetInvoice.roomCode}).`
            : `Đã tạo ${res.sentCount} tác vụ gửi nhắc nợ gắn về đúng hóa đơn gốc.`,
        });
        setReminderDialogOpen(false);
        setReminderTargetInvoice(null);
        void loadLiveDebts();
      } catch (err) {
        setReminderError(err instanceof Error ? err.message : 'Không thể gửi nhắc nợ.');
      } finally {
        setSendingReminder(false);
      }
      return;
    }

    const targetLabel = reminderTargetInvoice
      ? `${reminderTargetInvoice.invoiceNumber} (${reminderTargetInvoice.roomCode} · ${reminderTargetInvoice.primaryPayer})`
      : `${overdueItems.length > 0 ? overdueItems.length : debtItems.length} hóa đơn đang cần nhắc nợ`;

    toast.add({
      type: 'success',
      title: 'Đã gửi nhắc nợ (mẫu)',
      description: `Đã tạo tác vụ gửi nhắc nợ cho ${targetLabel}: "${trimmed}".`,
    });
    setReminderDialogOpen(false);
    setReminderTargetInvoice(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Công nợ &amp; theo dõi quá hạn
            {!liveMode && ` · ${FACILITY_SUMMARY.periodLabel}`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ưu tiên theo dõi hóa đơn quá hạn, đối soát phân bổ thanh toán về đúng hóa đơn gốc và gửi nhắc nợ.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {liveMode && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isDisabled={loading}
              onClick={() => void loadLiveDebts()}
            >
              <RefreshCw
                data-icon="inline-start"
                aria-hidden="true"
                className={cn(loading && 'animate-spin')}
              />
              Tải lại
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            isDisabled={loading || debtItems.length === 0}
            onClick={() => openReminderDialog(null)}
          >
            <Bell data-icon="inline-start" aria-hidden="true" />
            {overdueItems.length > 0
              ? `Nhắc nợ quá hạn (${overdueItems.length})`
              : 'Gửi nhắc nợ'}
          </Button>
        </div>
      </div>

      {!liveMode && <SampleDataNotice context="B09 / FR.02.3.1 · Công nợ & nhắc nợ" />}

      {role === 'admin' ? (
        <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Tổng công nợ tồn đọng</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-32" />
            ) : (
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
            )}
            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {debtItems.length} hóa đơn chưa thu đủ
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Nợ quá hạn thanh toán</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-32" />
            ) : (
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
            )}
            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {overdueItems.length} hóa đơn cần ưu tiên xử lý
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Đã thu một phần</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
              <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {partialItems.length} hóa đơn
              </div>
            )}
            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              Còn phải thu {formatVnd(partialRemainingVnd)}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Thu thừa chờ xử lý</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
              <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {pendingExcessCount} giao dịch
              </div>
            )}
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
            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
              <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {debtItems.length} hóa đơn
              </div>
            )}
            <div className="mt-0.5 text-xs text-muted-foreground">
              Theo dõi phân bổ thu tiền về từng hóa đơn gốc
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Hóa đơn quá hạn</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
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
            )}
            <div className="mt-0.5 text-xs text-muted-foreground">
              Ưu tiên nhắc nợ và kiểm tra biên lai thu
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Thanh toán một phần</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
              <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {partialItems.length} hóa đơn
              </div>
            )}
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
          {loading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredItems.length === 0 ? (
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
                    <TableHead>Phòng &amp; Người trả</TableHead>
                    <TableHead>Hạn thanh toán</TableHead>
                    <TableHead>Tình trạng</TableHead>
                    <TableHead>Tiến độ phân bổ</TableHead>
                    <TableHead className="text-right">Còn nợ</TableHead>
                    <TableHead className="px-5 text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedDebtItems.map((item) => {
                    const apiMeta = liveMode ? apiDebtById.get(item.id) : undefined;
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
                            onClick={() => void openLiveInvoiceDetail(item.id)}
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
                          {apiMeta && apiMeta.reminderCount > 0 && apiMeta.lastRemindedAt && (
                            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                              Đã nhắc {apiMeta.reminderCount} lần ·{' '}
                              {formatReminderDateTime(apiMeta.lastRemindedAt)}
                            </div>
                          )}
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
                                    onAction={() => void openLiveInvoiceDetail(item.id)}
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

      {liveMode && role === 'admin' && pendingExceptions.length > 0 && (
        <Card className="gap-0 border-[var(--status-attention)]/40 py-0 shadow-none">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base">
              Khoản thu thừa chờ xử lý ({pendingExceptions.length})
            </CardTitle>
            <CardDescription>
              Các giao dịch có tiền thực thu lớn hơn công nợ hóa đơn gốc, chờ Admin hoàn trả hoặc đối soát kèm ghi chú.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {pendingExceptions.map((exc) => {
              const noteVal = excessNoteMap[exc.paymentId] ?? '';
              const isResolving = resolvingPaymentId === exc.paymentId;
              return (
                <div
                  key={exc.paymentId}
                  className="flex flex-col gap-3 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-0.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void openLiveInvoiceDetail(exc.invoiceId)}
                        className="font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        {exc.invoiceNumber}
                      </button>
                      <span className="font-medium text-foreground">{exc.roomCode}</span>
                      <span className="text-muted-foreground">· {exc.primaryPayer}</span>
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      Thực thu {formatVnd(exc.amountVnd)} · Đã gạch nợ {formatVnd(exc.allocatedVnd)} ·{' '}
                      <strong className="text-[var(--status-attention)]">
                        Thừa {formatVnd(exc.excessVnd)}
                      </strong>{' '}
                      · Chứng từ {exc.evidenceCode}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      aria-label={`Ghi chú xử lý tiền thừa ${exc.invoiceNumber}`}
                      placeholder="Nhập ghi chú hoàn tiền (tối thiểu 3 ký tự)"
                      value={noteVal}
                      onChange={(e) =>
                        setExcessNoteMap((prev) => ({
                          ...prev,
                          [exc.paymentId]: e.target.value,
                        }))
                      }
                      className="h-8 w-64 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      isDisabled={isResolving || noteVal.trim().length < 3}
                      onClick={async () => {
                        setResolvingPaymentId(exc.paymentId);
                        try {
                          await resolvePaymentExcessApi(exc.paymentId, noteVal.trim());
                          toast.add({
                            type: 'success',
                            title: 'Đã xử lý khoản thu thừa',
                            description: `Đã hoàn & khóa ngoại lệ thu thừa cho ${exc.invoiceNumber}.`,
                          });
                          await loadLiveDebts();
                        } catch (err) {
                          toast.add({
                            type: 'error',
                            title: 'Không thể xử lý tiền thừa',
                            description:
                              err instanceof Error ? err.message : 'Vui lòng thử lại.',
                          });
                        } finally {
                          setResolvingPaymentId(null);
                        }
                      }}
                    >
                      {isResolving && <Spinner data-icon="inline-start" aria-hidden="true" />}
                      Xác nhận hoàn thừa
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <InvoiceDetailSheet
        invoice={detailInvoice}
        open={detailInvoice !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDetailInvoiceId(null);
            setLiveDetailInvoice(null);
          }
        }}
        role={role}
        liveMode={liveMode}
        onRequestPayment={(inv) => setPaymentInvoiceId(inv.id)}
        onInvoiceUpdated={(msg) => {
          if (msg) {
            toast.add({
              type: 'success',
              title: 'Đã cập nhật hóa đơn',
              description: msg,
            });
          }
          if (liveMode) {
            void loadLiveDebts();
          }
        }}
      />

      <ManualPaymentDialog
        invoice={paymentInvoice}
        open={paymentInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentInvoiceId(null);
        }}
        role={role}
        liveMode={liveMode}
        onRecorded={(_updated, msg) =>
          toast.add({
            type: 'success',
            title: 'Đã ghi nhận thanh toán',
            description: msg,
          })
        }
        onRecordedLive={(msg) => {
          toast.add({
            type: 'success',
            title: 'Đã ghi nhận thanh toán',
            description: msg,
          });
          void loadLiveDebts();
        }}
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
            Thông báo nhắc thanh toán gắn về đúng hóa đơn gốc, không thay đổi gốc phải thu.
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
            <FieldLabel>Kênh gửi nhắc nợ</FieldLabel>
            <div
              role="group"
              aria-label="Chọn kênh gửi nhắc nợ"
              className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/60 p-1"
            >
              {(
                [
                  { value: 'in_app', label: 'Trong ứng dụng', icon: Bell },
                  { value: 'email', label: 'Email cư dân', icon: Mail },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const selected = reminderChannel === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setReminderChannel(opt.value)}
                    className={cn(
                      'inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'border border-border/80 bg-card text-foreground shadow-xs'
                        : 'border border-transparent text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </Field>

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
              placeholder="Nhập nội dung nhắc thanh toán..."
              required
            />
            <FieldDescription>
              Ghi nhận lịch sử nhắc nợ và đẩy hàng đợi gửi thông báo tự động.
            </FieldDescription>
            {reminderError && <FieldError>{reminderError}</FieldError>}
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              isDisabled={sendingReminder}
              onClick={() => setReminderDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" isDisabled={sendingReminder}>
              {sendingReminder ? (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              ) : (
                <Bell data-icon="inline-start" aria-hidden="true" />
              )}
              Xác nhận gửi nhắc nợ
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
