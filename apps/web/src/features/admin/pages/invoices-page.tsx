import * as React from 'react';
import {
  Download,
  Eye,
  HandCoins,
  Layers,
  MoreHorizontal,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { ActiveDonutChart, type DonutSliceItem } from '@/features/admin/components/active-donut-chart';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { BillingReconciliationChart } from '@/features/admin/components/billing-reconciliation-chart';
import { InvoiceBatchDialog } from '@/features/admin/components/invoice-batch-dialog';
import { InvoiceDetailSheet } from '@/features/admin/components/invoice-detail-sheet';
import { ManualPaymentDialog } from '@/features/admin/components/manual-payment-dialog';
import {
  formatMonthRangeLabel,
  MonthWindowNav,
  useMonthWindow,
} from '@/features/admin/components/month-window-nav';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import {
  FACILITY_SUMMARY,
  type BillingReconciliationPoint,
  type InvoiceSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  fetchBillingPeriodsApi,
  fetchInvoicePdfPayloadApi,
  fetchInvoicesApi,
  fetchInvoiceSummaryApi,
  mapApiInvoiceToUi,
  type ApiBillingPeriodItem,
  type ApiInvoiceSummary,
} from '@/features/admin/lib/billing-api';
import { formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';
import { useOptionalPortalSession } from '@/ported/admin/components/auth/PortalSessionGate';

const INVOICE_STATUS_META: Record<
  InvoiceSampleItem['status'],
  { label: string; tone: StatusTone }
> = {
  paid: { label: 'Đã thanh toán', tone: 'occupied' },
  partially_paid: { label: 'Thanh toán một phần', tone: 'expiring' },
  issued: { label: 'Chờ thu tiền', tone: 'neutral' },
  overdue: { label: 'Quá hạn', tone: 'overdue' },
  void: { label: 'Đã hủy (Void)', tone: 'neutral' },
};

type StatusFilterValue = 'all' | InvoiceSampleItem['status'];

const STATUS_FILTERS: readonly { value: StatusFilterValue; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'issued', label: 'Chờ thu' },
  { value: 'partially_paid', label: 'Một phần' },
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'paid', label: 'Đã thu' },
  { value: 'void', label: 'Đã hủy' },
];

const adminCollectionChartConfig = {
  collected: { label: 'Thực thu đã ghi nhận', color: 'var(--status-occupied)' },
  outstanding: { label: 'Còn phải thu', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

const managerInvoiceChartConfig = {
  paid: { label: 'Đã thanh toán', color: 'var(--status-occupied)' },
  partially_paid: { label: 'Thanh toán một phần', color: 'var(--status-attention)' },
  issued: { label: 'Chờ thu tiền', color: 'var(--chart-1)' },
  overdue: { label: 'Quá hạn', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

export function InvoicesPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const sessionUser = useOptionalPortalSession();
  const liveMode = Boolean(sessionUser);

  const { invoices: sampleInvoices, reconciliationSeries: sampleReconciliation } =
    useAdminSampleStore();

  const [apiInvoices, setApiInvoices] = React.useState<InvoiceSampleItem[]>([]);
  const [apiSummary, setApiSummary] = React.useState<ApiInvoiceSummary | null>(null);
  const [apiPeriods, setApiPeriods] = React.useState<ApiBillingPeriodItem[]>([]);
  const [loading, setLoading] = React.useState(liveMode);

  const [statusFilter, setStatusFilter] = React.useState<StatusFilterValue>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [batchDialogOpen, setBatchDialogOpen] = React.useState(false);
  const [detailInvoiceId, setDetailInvoiceId] = React.useState<string | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);

  const loadLiveData = React.useCallback(async () => {
    if (!liveMode) return;
    setLoading(true);
    try {
      const [list, summary, periods] = await Promise.all([
        fetchInvoicesApi(),
        fetchInvoiceSummaryApi(),
        fetchBillingPeriodsApi(),
      ]);
      setApiInvoices(list.map(mapApiInvoiceToUi));
      setApiSummary(summary);
      setApiPeriods(periods);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không tải được dữ liệu hóa đơn',
        description:
          err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối máy chủ API.',
      });
    } finally {
      setLoading(false);
    }
  }, [liveMode]);

  React.useEffect(() => {
    void loadLiveData();
  }, [loadLiveData]);

  const invoices = liveMode ? apiInvoices : sampleInvoices;

  const filteredInvoices = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.roomCode.toLowerCase().includes(q) ||
        inv.primaryPayer.toLowerCase().includes(q) ||
        inv.periodLabel.toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, searchQuery]);

  const detailInvoice = React.useMemo(
    () => invoices.find((item) => item.id === detailInvoiceId) ?? null,
    [invoices, detailInvoiceId],
  );
  const paymentInvoice = React.useMemo(
    () => invoices.find((item) => item.id === paymentInvoiceId) ?? null,
    [invoices, paymentInvoiceId],
  );

  const reconciliationSeries: readonly BillingReconciliationPoint[] = React.useMemo(() => {
    if (!liveMode) return sampleReconciliation;
    return (apiSummary?.reconciliationSeries ?? []).map((p) => ({
      month: p.monthLabel,
      issuedVnd: p.issuedVnd,
      collectedVnd: p.collectedVnd,
    }));
  }, [liveMode, sampleReconciliation, apiSummary]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedInvoices,
    setPage,
  } = usePagination(filteredInvoices, 8);

  const {
    visibleData: selectedPeriodWindow,
    canPrev: canPrevPeriod,
    canNext: canNextPeriod,
    goPrev: goPrevPeriod,
    goNext: goNextPeriod,
  } = useMonthWindow(reconciliationSeries, 1);
  const {
    visibleData: visibleReconciliationSeries,
    canPrev: canPrevRecon,
    canNext: canNextRecon,
    goPrev: goPrevRecon,
    goNext: goNextRecon,
  } = useMonthWindow(reconciliationSeries, 6);

  const reconRangeLabel = formatMonthRangeLabel(visibleReconciliationSeries);
  const selectedPeriod = selectedPeriodWindow[0] ?? {
    month: 'Hiện tại',
    issuedVnd: liveMode ? apiSummary?.totalIssuedVnd ?? 0 : FACILITY_SUMMARY.totalBilledVnd,
    collectedVnd: liveMode
      ? apiSummary?.totalCollectedVnd ?? 0
      : FACILITY_SUMMARY.totalCollectedVnd,
  };
  const selectedOutstandingVnd = Math.max(
    0,
    selectedPeriod.issuedVnd - selectedPeriod.collectedVnd,
  );
  const selectedRatePercent =
    selectedPeriod.issuedVnd > 0
      ? ((selectedPeriod.collectedVnd / selectedPeriod.issuedVnd) * 100).toFixed(1)
      : '0.0';

  const adminCollectionSlices: DonutSliceItem[] = [
    {
      key: 'collected',
      label: 'Thực thu đã ghi nhận',
      shortLabel: 'Đã thu',
      value: selectedPeriod.collectedVnd,
      fill: 'var(--color-collected)',
    },
    {
      key: 'outstanding',
      label: 'Còn phải thu',
      shortLabel: 'Còn nợ',
      value: selectedOutstandingVnd,
      fill: 'var(--color-outstanding)',
    },
  ];

  const managerCounts = liveMode && apiSummary
    ? apiSummary.counts
    : {
        paid: invoices.filter((i) => i.status === 'paid').length,
        partially_paid: invoices.filter((i) => i.status === 'partially_paid').length,
        issued: invoices.filter((i) => i.status === 'issued').length,
        overdue: invoices.filter((i) => i.status === 'overdue').length,
      };

  const managerStatusSlices: DonutSliceItem[] = [
    {
      key: 'paid',
      label: 'Đã thanh toán',
      shortLabel: 'Đã thu đủ',
      value: managerCounts.paid,
      fill: 'var(--color-paid)',
    },
    {
      key: 'partially_paid',
      label: 'Thanh toán một phần',
      shortLabel: 'Một phần',
      value: managerCounts.partially_paid,
      fill: 'var(--color-partially_paid)',
    },
    {
      key: 'issued',
      label: 'Chờ thu tiền',
      shortLabel: 'Chờ thu',
      value: managerCounts.issued,
      fill: 'var(--color-issued)',
    },
    {
      key: 'overdue',
      label: 'Quá hạn',
      shortLabel: 'Quá hạn',
      value: managerCounts.overdue,
      fill: 'var(--color-overdue)',
    },
  ];

  const handleQuickPdf = async (invoice: InvoiceSampleItem) => {
    if (!liveMode) {
      toast.add({
        type: 'info',
        title: 'Chế độ dữ liệu mẫu',
        description: `Đăng nhập hệ thống để tải bản in cho ${invoice.invoiceNumber}.`,
      });
      return;
    }
    try {
      const payload = await fetchInvoicePdfPayloadApi(invoice.id);
      const win = window.open('', '_blank', 'noopener,noreferrer');
      if (win) {
        const linesHtml = payload.invoice.lines
          .map(
            (l) =>
              `<tr><td style="padding:6px;border-bottom:1px solid #ddd">${l.description}</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right">${l.quantity} ${l.unitLabel}</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right">${formatVnd(l.unitPriceVnd)}</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right"><strong>${formatVnd(l.amountVnd)}</strong></td></tr>`,
          )
          .join('');
        win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${payload.invoice.invoiceNumber}</title></head><body style="font-family:sans-serif;max-width:720px;margin:24px auto;color:#111"><h2>${payload.organizationName}</h2><p style="color:#555;margin-top:-8px">${payload.organizationAddress}</p><hr/><h3>HÓA ĐƠN THU PHÍ · ${payload.invoice.invoiceNumber}</h3><p>Phòng: <strong>${payload.invoice.roomCode}</strong> · Cư dân: <strong>${payload.invoice.primaryPayer}</strong> · Hạn thu: <strong>${payload.invoice.dueOn}</strong></p><table style="width:100%;border-collapse:collapse;margin-top:12px"><thead><tr style="background:#f5f5f5"><th style="padding:6px;text-align:left">Khoản mục</th><th style="padding:6px;text-align:right">SL</th><th style="padding:6px;text-align:right">Đơn giá</th><th style="padding:6px;text-align:right">Thành tiền</th></tr></thead><tbody>${linesHtml}</tbody></table><p style="text-align:right;font-size:16px;margin-top:16px"><strong>Tổng nghĩa vụ kỳ mới: ${formatVnd(payload.invoice.currentTotalVnd)}</strong></p><p style="text-align:right;color:#555">Đã thu: ${formatVnd(payload.invoice.paidVnd)} · Còn nợ: <strong>${formatVnd(payload.invoice.outstandingVnd)}</strong></p><script>window.print()</script></body></html>`);
        win.document.close();
      }
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không thể mở bản in hóa đơn',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Hóa đơn &amp; thu phí
            {!liveMode && ` · ${FACILITY_SUMMARY.periodLabel}`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Kiểm tra dữ liệu để phát hành lô hóa đơn bất biến và ghi nhận thu tiền thủ công có chứng từ.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {liveMode && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isDisabled={loading}
              onClick={() => void loadLiveData()}
            >
              <RefreshCw
                data-icon="inline-start"
                aria-hidden="true"
                className={cn(loading && 'animate-spin')}
              />
              Tải lại
            </Button>
          )}
          <Button type="button" size="sm" onClick={() => setBatchDialogOpen(true)}>
            <Layers data-icon="inline-start" aria-hidden="true" />
            Phát hành lô hóa đơn
          </Button>
        </div>
      </div>

      {!liveMode && <SampleDataNotice context="B06–B08 · Hóa đơn & thu phí" />}

      {role === 'admin' ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="flex flex-col shadow-none xl:col-span-5">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Tiến độ thu ngân (Kỳ {selectedPeriod.month})
                </CardTitle>
                {reconciliationSeries.length > 1 && (
                  <MonthWindowNav
                    rangeLabel={`Kỳ ${selectedPeriod.month}`}
                    canPrev={canPrevPeriod}
                    canNext={canNextPeriod}
                    onPrev={goPrevPeriod}
                    onNext={goNextPeriod}
                  />
                )}
              </div>
              <CardDescription className="tabular-nums">
                Tỷ lệ thực thu đạt {selectedRatePercent}% trên tổng phát hành.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-0">
              {loading ? (
                <Skeleton className="mt-4 h-52 w-full rounded-lg" />
              ) : selectedPeriod.issuedVnd === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có hóa đơn phát hành trong kỳ.
                </div>
              ) : (
                <>
                  <ActiveDonutChart
                    items={adminCollectionSlices}
                    config={adminCollectionChartConfig}
                    centerLabel="Tỷ lệ thu"
                    formatValue={(val) => formatVnd(val)}
                    formatCenterValue={(item, total) =>
                      total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
                    }
                  />
                  <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                    <span className="text-muted-foreground">Tổng lập hóa đơn</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatVnd(selectedPeriod.issuedVnd)}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="flex flex-col shadow-none xl:col-span-7">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Đối soát Phát hành vs Thực thu
                </CardTitle>
                {reconciliationSeries.length > 1 && (
                  <MonthWindowNav
                    rangeLabel={reconRangeLabel}
                    canPrev={canPrevRecon}
                    canNext={canNextRecon}
                    onPrev={goPrevRecon}
                    onNext={goNextRecon}
                  />
                )}
              </div>
              <CardDescription className="tabular-nums">
                Tổng hợp nghĩa vụ phát hành và số tiền đã thực thu theo từng kỳ.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {loading ? (
                <Skeleton className="mt-4 h-60 w-full rounded-lg" />
              ) : visibleReconciliationSeries.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có dữ liệu đối soát theo kỳ.
                </div>
              ) : (
                <BillingReconciliationChart
                  data={visibleReconciliationSeries}
                  showToolbar={false}
                  heightClassName="h-[265px]"
                />
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base">
              Trạng thái xử lý hóa đơn vận hành
            </CardTitle>
            <CardDescription>
              Theo phân quyền vận hành, quản lý theo dõi trạng thái và thu tiền từng hóa đơn, không xem tổng doanh thu toàn cơ sở.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="mt-4 h-52 w-full rounded-lg" />
            ) : (
              <ActiveDonutChart
                items={managerStatusSlices}
                config={managerInvoiceChartConfig}
                centerLabel="Hóa đơn"
                formatValue={(val) => `${val} hóa đơn`}
              />
            )}
          </CardContent>
        </Card>
      )}

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Danh sách hóa đơn theo phòng</CardTitle>
            <CardDescription>
              Nợ cũ chỉ hiển thị để tham khảo và vẫn được phân bổ thanh toán về đúng hóa đơn gốc.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-48">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm mã HĐ, phòng, cư dân..."
                aria-label="Tìm kiếm hóa đơn"
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div
              role="group"
              aria-label="Lọc trạng thái hóa đơn"
              className="inline-flex flex-wrap items-center rounded-md border border-border bg-background p-0.5"
            >
              {STATUS_FILTERS.map((option) => {
                const selected = statusFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setStatusFilter(option.value);
                      setPage(1);
                    }}
                    className={cn(
                      'rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {loading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : pagedInvoices.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-foreground">Chưa có hóa đơn phù hợp</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Bấm &ldquo;Phát hành lô hóa đơn&rdquo; để kiểm tra dữ liệu và tạo hóa đơn cho kỳ hiện tại.
              </p>
            </div>
          ) : (
            <>
              <Table aria-label="Bảng danh sách hóa đơn kỳ hiện tại">
                <TableHeader>
                  <TableRow>
                    <TableHead>Số hóa đơn</TableHead>
                    <TableHead>Phòng</TableHead>
                    <TableHead>Người trả chính</TableHead>
                    <TableHead className="text-right">Nghĩa vụ kỳ mới</TableHead>
                    <TableHead className="text-right">Nợ cũ tham chiếu</TableHead>
                    <TableHead className="text-right">Đã thu</TableHead>
                    <TableHead className="text-right">Còn nợ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedInvoices.map((invoice) => {
                    const statusMeta = INVOICE_STATUS_META[invoice.status];
                    const hasPendingExcess = invoice.payments.some(
                      (p) => p.excessVnd > 0 && !p.excessResolved,
                    );
                    const payable = invoice.status !== 'void' && invoice.outstandingVnd > 0;
                    return (
                      <TableRow key={invoice.id}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setDetailInvoiceId(invoice.id)}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {invoice.invoiceNumber}
                          </button>
                          <div className="text-xs text-muted-foreground">
                            {invoice.periodLabel}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {invoice.roomCode}
                        </TableCell>
                        <TableCell>{invoice.primaryPayer}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatVnd(invoice.currentTotalVnd)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {invoice.priorDebtDisplayVnd > 0
                            ? formatVnd(invoice.priorDebtDisplayVnd)
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {formatVnd(invoice.paidVnd)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-foreground tabular-nums">
                          {formatVnd(invoice.outstandingVnd)}
                        </TableCell>
                        <TableCell>
                          <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                          {hasPendingExcess && (
                            <div className="mt-0.5 text-xs text-[var(--status-attention)]">
                              Có tiền thừa chờ xử lý
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {payable && (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() => setPaymentInvoiceId(invoice.id)}
                              >
                                <HandCoins data-icon="inline-start" aria-hidden="true" />
                                Thu tiền
                              </Button>
                            )}
                            <DropdownMenuTrigger>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Thao tác hóa đơn ${invoice.invoiceNumber}`}
                              >
                                <MoreHorizontal />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuGroup>
                                  <DropdownMenuLabel>
                                    {invoice.invoiceNumber} · {invoice.roomCode}
                                  </DropdownMenuLabel>
                                  <DropdownMenuItem
                                    textValue="Xem chi tiết bảng kê"
                                    onAction={() => setDetailInvoiceId(invoice.id)}
                                  >
                                    <Eye />
                                    Xem chi tiết &amp; bảng kê
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    textValue="Ghi nhận thu tiền"
                                    isDisabled={!payable}
                                    onAction={() => setPaymentInvoiceId(invoice.id)}
                                  >
                                    <HandCoins />
                                    {payable
                                      ? 'Ghi nhận thu tiền thủ công'
                                      : invoice.status === 'void'
                                        ? 'Hóa đơn đã hủy'
                                        : 'Đã thu đủ hóa đơn'}
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuGroup>
                                  <DropdownMenuItem
                                    textValue="Tải hóa đơn PDF"
                                    onAction={() => void handleQuickPdf(invoice)}
                                  >
                                    <Download />
                                    In / Tải hóa đơn PDF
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
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                endIndex={endIndex}
                itemLabel="hóa đơn"
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <InvoiceBatchDialog
        open={batchDialogOpen}
        onOpenChange={setBatchDialogOpen}
        role={role}
        liveMode={liveMode}
        billingPeriods={apiPeriods}
        onIssued={(msg) => {
          toast.add({
            type: 'success',
            title: 'Phát hành lô hóa đơn',
            description: msg,
          });
          setPage(1);
          if (liveMode) {
            void loadLiveData();
          }
        }}
      />

      <InvoiceDetailSheet
        invoice={detailInvoice}
        open={detailInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setDetailInvoiceId(null);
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
            void loadLiveData();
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
          void loadLiveData();
        }}
      />
    </div>
  );
}
