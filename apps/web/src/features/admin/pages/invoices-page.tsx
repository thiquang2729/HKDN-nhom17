import * as React from 'react';
import {
  AlertCircle,
  BarChart3,
  Layers,
  LineChart as LineChartIcon,
  PieChart,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ActiveDonutChart, type DonutSliceItem } from '@/features/admin/components/active-donut-chart';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { ApiPayWebhooksPanel } from '@/features/admin/components/apipay-webhooks-panel';
import { PaymentRequestsPanel } from '@/features/admin/components/payment-requests-panel';
import { BillingReconciliationChart } from '@/features/admin/components/billing-reconciliation-chart';
import { InvoiceBatchDialog } from '@/features/admin/components/invoice-batch-dialog';
import { InvoiceDetailSheet } from '@/features/admin/components/invoice-detail-sheet';
import { ManualPaymentDialog } from '@/features/admin/components/manual-payment-dialog';
import { matchesMonth, MonthFilter, useMonthSelection } from '@/features/admin/components/month-filter';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import type {
  BillingReconciliationPoint,
  InvoiceSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  fetchBillingPeriodsApi,
  fetchInvoiceByIdApi,
  fetchInvoicesApi,
  mapApiInvoiceToUi,
  type ApiBillingPeriodItem,
} from '@/features/admin/lib/billing-api';
import { formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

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
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'paid', label: 'Đã thu' },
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

  const [invoices, setInvoices] = React.useState<InvoiceSampleItem[]>([]);
  const [period, setPeriod] = useMonthSelection();
  const [apiPeriods, setApiPeriods] = React.useState<ApiBillingPeriodItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [statusFilter, setStatusFilter] = React.useState<StatusFilterValue>('all');
  const [chartView, setChartView] = React.useState<'bar' | 'line' | 'donut'>('bar');

  const [batchDialogOpen, setBatchDialogOpen] = React.useState(false);
  const [detailInvoice, setDetailInvoice] = React.useState<InvoiceSampleItem | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);

  const loadLiveData = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [list, periods] = await Promise.all([
        fetchInvoicesApi(),
        fetchBillingPeriodsApi(),
      ]);
      setInvoices(list.map(mapApiInvoiceToUi));
      setApiPeriods(periods);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối máy chủ API.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadLiveData();
  }, [loadLiveData]);

  const openInvoiceDetail = React.useCallback(
    async (invoiceId: string) => {
      const fallback = invoices.find((item) => item.id === invoiceId) ?? null;
      if (fallback) {
        setDetailInvoice(fallback);
      }
      try {
        const full = await fetchInvoiceByIdApi(invoiceId);
        setDetailInvoice(mapApiInvoiceToUi(full));
      } catch (err) {
        if (!fallback) {
          toast.add({
            type: 'error',
            title: 'Không tải được chi tiết hóa đơn',
            description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
          });
        }
      }
    },
    [invoices],
  );

  const invoiceMonthKeys = apiPeriods.map(item => item.code);
  const periodInvoices = React.useMemo(
    () => invoices.filter(invoice => matchesMonth(invoice.periodLabel, period)),
    [invoices, period],
  );
  const filteredInvoices = React.useMemo(
    () => statusFilter === 'all' ? periodInvoices : periodInvoices.filter(invoice => invoice.status === statusFilter),
    [periodInvoices, statusFilter],
  );

  const paymentInvoice = React.useMemo(
    () => invoices.find((item) => item.id === paymentInvoiceId) ?? null,
    [invoices, paymentInvoiceId],
  );

  const visibleReconciliationSeries: readonly BillingReconciliationPoint[] = React.useMemo(() => {
    const byMonth = new Map<string, BillingReconciliationPoint>();
    for (const invoice of periodInvoices) {
      if (invoice.status === 'void') continue;
      const key = invoice.periodLabel;
      const point = byMonth.get(key) ?? { month: 'T' + Number(key.slice(5)) + '/' + key.slice(0, 4), issuedVnd: 0, collectedVnd: 0 };
      byMonth.set(key, {
        ...point,
        issuedVnd: point.issuedVnd + invoice.currentTotalVnd,
        collectedVnd: point.collectedVnd + invoice.paidVnd,
      });
    }
    return [...byMonth.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([, point]) => point);
  }, [periodInvoices]);

  const filteredTotals = React.useMemo(() => {
    let validCount = 0;
    let totalCurrentVnd = 0;
    let totalPaidVnd = 0;
    let totalOutstandingVnd = 0;
    for (const inv of filteredInvoices) {
      if (inv.status === 'void') continue;
      validCount += 1;
      totalCurrentVnd += inv.currentTotalVnd;
      totalPaidVnd += inv.paidVnd;
      totalOutstandingVnd += inv.outstandingVnd;
    }
    return {
      validCount,
      totalCurrentVnd,
      totalPaidVnd,
      totalOutstandingVnd,
    };
  }, [filteredInvoices]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedInvoices,
    setPage,
  } = usePagination(filteredInvoices, 8);

  const selectedPeriod = {
    month: period.month === 'all' ? 'Năm ' + period.year : 'T' + Number(period.month) + '/' + period.year,
    issuedVnd: visibleReconciliationSeries.reduce((total, point) => total + point.issuedVnd, 0),
    collectedVnd: visibleReconciliationSeries.reduce((total, point) => total + point.collectedVnd, 0),
  };
  const selectedOutstandingVnd = Math.max(0, selectedPeriod.issuedVnd - selectedPeriod.collectedVnd);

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

  const managerCounts = {
    paid: periodInvoices.filter(invoice => invoice.status === 'paid').length,
    partially_paid: periodInvoices.filter(invoice => invoice.status === 'partially_paid').length,
    issued: periodInvoices.filter(invoice => invoice.status === 'issued').length,
    overdue: periodInvoices.filter(invoice => invoice.status === 'overdue').length,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <MonthFilter value={period} monthKeys={invoiceMonthKeys} onChange={value => { setPeriod(value); setPage(1); }} />
        <Button type="button" size="sm" onClick={() => setBatchDialogOpen(true)}>
          <Layers data-icon="inline-start" aria-hidden="true" />
          Phát hành hóa đơn
        </Button>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được dữ liệu hóa đơn</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void loadLiveData()}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {(!loadError || apiPeriods.length > 0) && (role === 'admin' ? (
        <Card className="flex flex-col shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">
                {chartView === 'donut'
                  ? `Tiến độ thu ngân (Kỳ ${selectedPeriod.month})`
                  : 'Đối soát Phát hành vs Thực thu'}
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <ToggleGroup
                  variant="outline"
                  size="sm"
                  spacing={0}
                  aria-label="Chọn loại biểu đồ"
                  value={[chartView]}
                  onValueChange={(values) => {
                    const next = values[0];
                    if (next === 'bar' || next === 'line' || next === 'donut') {
                      setChartView(next);
                    }
                  }}
                >
                  <ToggleGroupItem value="bar" aria-label="Biểu đồ cột">
                    <BarChart3 className="size-3.5" aria-hidden="true" />
                    Cột
                  </ToggleGroupItem>
                  <ToggleGroupItem value="line" aria-label="Biểu đồ đường">
                    <LineChartIcon className="size-3.5" aria-hidden="true" />
                    Đường
                  </ToggleGroupItem>
                  <ToggleGroupItem value="donut" aria-label="Biểu đồ tròn">
                    <PieChart className="size-3.5" aria-hidden="true" />
                    Tròn
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {loading ? (
              <Skeleton className="h-60 w-full rounded-lg" />
            ) : chartView === 'donut' ? (
              selectedPeriod.issuedVnd === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Chưa có hóa đơn phát hành trong kỳ.
                </div>
              ) : (
                <div className="mx-auto max-w-xl space-y-4">
                  <ActiveDonutChart
                    items={adminCollectionSlices}
                    config={adminCollectionChartConfig}
                    centerLabel="Tỷ lệ thu"
                    formatValue={(val) => formatVnd(val)}
                    formatCenterValue={(item, total) =>
                      total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
                    }
                  />
                  <div className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-muted/20 text-center text-xs">
                    <div className="px-3 py-2">
                      <p className="text-muted-foreground">Tổng lập hóa đơn</p>
                      <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                        {formatVnd(selectedPeriod.issuedVnd)}
                      </p>
                    </div>
                    <div className="px-3 py-2">
                      <p className="text-muted-foreground">Thực thu</p>
                      <p className="mt-0.5 font-semibold text-[var(--status-occupied)] tabular-nums">
                        {formatVnd(selectedPeriod.collectedVnd)}
                      </p>
                    </div>
                    <div className="px-3 py-2">
                      <p className="text-muted-foreground">Còn phải thu</p>
                      <p className="mt-0.5 font-semibold text-[var(--status-overdue)] tabular-nums">
                        {formatVnd(selectedOutstandingVnd)}
                      </p>
                    </div>
                  </div>
                </div>
              )
            ) : visibleReconciliationSeries.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Chưa có dữ liệu đối soát theo kỳ.
              </div>
            ) : (
              <BillingReconciliationChart
                data={visibleReconciliationSeries}
                variant={chartView}
                showToolbar={false}
                heightClassName="h-[265px]"
              />
            )}
          </CardContent>
        </Card>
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
      ))}

      <Tabs defaultValue="invoices" className="space-y-4">
        <TabsList variant="line" className="border-b border-border w-full justify-start">
          <TabsTrigger value="invoices">Danh sách hóa đơn</TabsTrigger>
          {role === 'admin' && (
            <TabsTrigger value="payment-requests">Yêu cầu thanh toán</TabsTrigger>
          )}
          <TabsTrigger value="webhooks">Lịch sử Webhook ngân hàng</TabsTrigger>
        </TabsList>

        <TabsContent value="invoices">
          <Card className="shadow-none">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <CardTitle className="text-base">Danh sách hóa đơn theo phòng</CardTitle>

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
            </CardHeader>

        <CardContent className="pt-0">
          {loading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : loadError && invoices.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-destructive">
                Không thể hiển thị danh sách hóa đơn do lỗi kết nối API.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void loadLiveData()}
              >
                Thử lại
              </Button>
            </div>
          ) : pagedInvoices.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-foreground">Chưa có hóa đơn phù hợp</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Bấm &ldquo;Phát hành hóa đơn&rdquo; để kiểm tra dữ liệu và tạo hóa đơn cho kỳ hiện tại.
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
                    <TableHead className="text-right">Đã thu</TableHead>
                    <TableHead className="text-right">Còn nợ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedInvoices.map((invoice) => {
                    const statusMeta = INVOICE_STATUS_META[invoice.status];
                    const hasPendingExcess = invoice.payments.some(
                      (p) => p.excessVnd > 0 && !p.excessResolved,
                    );
                    return (
                      <TableRow key={invoice.id}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => void openInvoiceDetail(invoice.id)}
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
                      </TableRow>
                    );
                  })}
                </TableBody>
                {role === 'admin' && (
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={3} className="font-semibold text-foreground">
                        Tổng cộng ({filteredTotals.validCount} hóa đơn hợp lệ)
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground tabular-nums">
                        {formatVnd(filteredTotals.totalCurrentVnd)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-[var(--status-occupied)] tabular-nums">
                        {formatVnd(filteredTotals.totalPaidVnd)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-[var(--status-overdue)] tabular-nums">
                        {formatVnd(filteredTotals.totalOutstandingVnd)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                endIndex={endIndex}
                showSummary={false}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        {role === 'admin' && (
          <TabsContent value="payment-requests">
            <PaymentRequestsPanel invoiceIds={new Set(periodInvoices.map(invoice => invoice.id))} onUpdated={() => void loadLiveData()} />
          </TabsContent>
        )}

        <TabsContent value="webhooks">
          <ApiPayWebhooksPanel key={period.year + period.month} period={period} onOpenInvoice={(invoiceId) => void openInvoiceDetail(invoiceId)} />
        </TabsContent>
      </Tabs>

      <InvoiceBatchDialog
        open={batchDialogOpen}
        onOpenChange={setBatchDialogOpen}
        role={role}
        billingPeriods={apiPeriods}
        onIssued={(msg) => {
          toast.add({
            type: 'success',
            title: 'Phát hành hóa đơn',
            description: msg,
          });
          setPage(1);
          void loadLiveData();
        }}
      />

      <InvoiceDetailSheet
        invoice={detailInvoice}
        open={detailInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setDetailInvoice(null);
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
          void loadLiveData();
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
          void loadLiveData();
        }}
      />
    </div>
  );
}
