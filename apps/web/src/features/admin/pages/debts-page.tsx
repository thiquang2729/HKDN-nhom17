import * as React from 'react';
import {
  AlertCircle,
  Bell,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { matchesMonth, MonthFilter, useMonthSelection } from '@/features/admin/components/month-filter';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { toast } from '@/components/ui/toast';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { InvoiceDetailSheet } from '@/features/admin/components/invoice-detail-sheet';
import { ManualPaymentDialog } from '@/features/admin/components/manual-payment-dialog';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import type { InvoiceSampleItem } from '@/features/admin/data/sample-portal-data';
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
  type ApiPaymentExceptionItem,
} from '@/features/admin/lib/debts-api';
import { formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type DebtFilter = 'all' | 'overdue' | 'issued';

export function DebtsPage() {
  const { role } = useOutletContext<AdminOutletContext>();

  const [apiDebts, setApiDebts] = React.useState<ApiDebtItem[]>([]);
  const [pendingExceptions, setPendingExceptions] = React.useState<ApiPaymentExceptionItem[]>([]);
  const [excessNoteMap, setExcessNoteMap] = React.useState<Record<string, string>>({});
  const [resolvingPaymentId, setResolvingPaymentId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [period, setPeriod] = useMonthSelection();
  const [filter, setFilter] = React.useState<DebtFilter>('all');

  const [liveDetailInvoice, setLiveDetailInvoice] = React.useState<InvoiceSampleItem | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);

  const [now, setNow] = React.useState(Date.now);
  const [sendingInvoiceId, setSendingInvoiceId] = React.useState<string | null>(null);
  const pendingSend = React.useRef(false);

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadLiveDebts = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [res, exceptionsRes] = await Promise.all([
        fetchDebtsApi(),
        role === 'admin'
          ? fetchPaymentExceptionsApi('false').catch(() => null)
          : Promise.resolve(null),
      ]);
      setApiDebts(res.items);
      setPendingExceptions(exceptionsRes?.items ?? []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối máy chủ API.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [role]);

  React.useEffect(() => {
    void loadLiveDebts();
  }, [loadLiveDebts]);

  const openLiveInvoiceDetail = React.useCallback(async (invoiceId: string) => {
    try {
      const full = await fetchInvoiceByIdApi(invoiceId);
      setLiveDetailInvoice(mapApiInvoiceToUi(full));
    } catch (err) {
      setLiveDetailInvoice(null);
      toast.add({
        type: 'error',
        title: 'Không tải được chi tiết hóa đơn gốc',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    }
  }, []);

  const periodDebts = React.useMemo(
    () => apiDebts.filter(item => matchesMonth(item.periodCode, period)),
    [apiDebts, period],
  );
  const periodExceptions = pendingExceptions.filter(item => matchesMonth(item.periodCode, period));
  const debtItems = React.useMemo(
    () => periodDebts.map(mapApiDebtToInvoiceItem),
    [periodDebts],
  );

  const apiDebtById = React.useMemo(
    () => new Map(apiDebts.map((item) => [item.invoiceId, item])),
    [apiDebts],
  );

  const overdueItems = React.useMemo(
    () => debtItems.filter((invoice) => invoice.status === 'overdue'),
    [debtItems],
  );
  const issuedItems = React.useMemo(
    () => debtItems.filter((invoice) => invoice.status === 'issued'),
    [debtItems],
  );

  const totalOutstandingVnd = debtItems.reduce((total, invoice) => total + invoice.outstandingVnd, 0);
  const overdueTotalVnd = overdueItems.reduce((total, invoice) => total + invoice.outstandingVnd, 0);

  const filteredItems = React.useMemo(
    () => filter === 'all' ? debtItems : debtItems.filter(item => item.status === filter),
    [debtItems, filter],
  );

  const detailInvoice = liveDetailInvoice;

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
    { value: 'issued', label: 'Chờ thu', count: issuedItems.length },
  ];

  const sendReminder = async (item: InvoiceSampleItem) => {
    const nextReminderAt = apiDebtById.get(item.id)?.nextReminderAt;
    if (pendingSend.current || (nextReminderAt && Date.parse(nextReminderAt) > Date.now())) return;

    pendingSend.current = true;
    setSendingInvoiceId(item.id);
    try {
      await sendDebtRemindersApi({
        invoiceId: item.id,
        channel: 'in_app',
        reason: 'Nhắc thanh toán hóa đơn ' + item.invoiceNumber,
      }, crypto.randomUUID());
      toast.add({
        type: 'success',
        title: 'Đã gửi nhắc nợ',
        description: 'Cư dân phòng ' + item.roomCode + ' đã nhận thông báo trong cổng cư dân.',
      });
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Chưa gửi được nhắc nợ',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      try {
        await loadLiveDebts();
      } finally {
        pendingSend.current = false;
        setSendingInvoiceId(null);
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
        <MonthFilter value={period} monthKeys={[...apiDebts, ...pendingExceptions].map(item => item.periodCode)}
          onChange={value => { setPeriod(value); setPage(1); }} />
      </div>
      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được dữ liệu công nợ</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void loadLiveDebts()}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {(!loadError || apiDebts.length > 0) && (role === 'admin' ? (
        <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0">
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

        </div>
      ) : (
        <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Hóa đơn còn nợ</div>
            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
              <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {debtItems.length} hóa đơn
              </div>
            )}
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
          </div>

        </div>
      ))}

      <Card className="gap-0 py-0 shadow-none">
        <CardHeader className="gap-4 border-b border-border py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-base">Danh sách hóa đơn còn phải thu</CardTitle>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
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
          ) : loadError && debtItems.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-destructive">
                Không thể hiển thị danh sách công nợ do lỗi kết nối API.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void loadLiveDebts()}
              >
                Thử lại
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              {debtItems.length === 0
                ? 'Không còn hóa đơn nào có công nợ tồn đọng.'
                : 'Không tìm thấy hóa đơn công nợ phù hợp với bộ lọc hiện tại.'}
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
                    <TableHead className="text-right">Còn nợ</TableHead>
                    <TableHead className="px-5 text-right">Nhắc nợ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedDebtItems.map((item) => {
                    const apiMeta = apiDebtById.get(item.id);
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
                    const nextReminderAt = apiMeta?.nextReminderAt;
                    const coolingDown = Boolean(nextReminderAt && Date.parse(nextReminderAt) > now);
                    const sending = sendingInvoiceId === item.id;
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
                          <Button type="button" size="xs" variant="outline"
                            isDisabled={sendingInvoiceId !== null || coolingDown}
                            aria-label={'Gửi nhắc nợ hóa đơn ' + item.invoiceNumber}
                            onClick={() => void sendReminder(item)}
                          >
                            {sending ? <Spinner data-icon="inline-start" /> : <Bell data-icon="inline-start" />}
                            Gửi nhắc nợ
                          </Button>
                          {coolingDown && nextReminderAt && (
                            <div className="mt-1 text-xs text-muted-foreground">
                              Gửi lại từ {formatReminderDateTime(nextReminderAt)}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className="px-5">
                <TablePagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  showSummary={false}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {role === 'admin' && periodExceptions.length > 0 && (
        <Card className="gap-0 border-[var(--status-attention)]/40 py-0 shadow-none">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base">
              Khoản thu thừa chờ xử lý ({periodExceptions.length})
            </CardTitle>
            <CardDescription>
              Các giao dịch có tiền thực thu lớn hơn công nợ hóa đơn gốc, chờ Admin hoàn trả hoặc đối soát kèm ghi chú.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {periodExceptions.map((exc) => {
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
            setLiveDetailInvoice(null);
          }
        }}
        role={role}
        onRequestPayment={(inv) => setPaymentInvoiceId(inv.id)}
        onInvoiceUpdated={(msg) => {
          if (msg) {
            toast.add({
              type: 'success',
              title: 'Đã cập nhật hóa đơn',
              description: msg,
            });
          }
          void loadLiveDebts();
        }}
      />

      <ManualPaymentDialog
        invoice={paymentInvoice}
        open={paymentInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentInvoiceId(null);
        }}
        onRecorded={(msg) => {
          toast.add({
            type: 'success',
            title: 'Đã ghi nhận thanh toán',
            description: msg,
          });
          void loadLiveDebts();
        }}
      />

    </div>
  );
}
