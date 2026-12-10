import * as React from 'react';
import { matchesMonth, MonthFilter, monthDateRange, useMonthSelection } from '@/features/admin/components/month-filter';
import {
  AlertCircle,
  ArrowRight,
  Download,
  FileSpreadsheet,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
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
import {
  ActiveDonutChart,
  type DonutSliceItem,
} from '@/features/admin/components/active-donut-chart';
import { BillingReconciliationChart } from '@/features/admin/components/billing-reconciliation-chart';
import { MonthlyDualBarChart } from '@/features/admin/components/monthly-dual-bar-chart';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import { UtilityConsumptionChart } from '@/features/admin/components/utility-consumption-chart';
import { formatNumber, formatVnd } from '@/features/admin/lib/format';
import {
  downloadReportCsvApi,
  fetchMonthlyReportApi,
  fetchReportPdfPayloadApi,
  openPrintableReportPdf,
  ReportsApiError,
  type ApiMonthlyReportResponse,
} from '@/features/admin/lib/reports-api';


const revenueChartConfig = {
  rent: { label: 'Tiền thuê phòng', color: 'var(--chart-1)' },
  electricity: { label: 'Tiền điện', color: 'var(--chart-3)' },
  water: { label: 'Tiền nước', color: 'var(--chart-4)' },
  services: { label: 'Dịch vụ & phụ thu', color: 'var(--chart-2)' },
} satisfies ChartConfig;

const cashFlowChartConfig = {
  inflowVnd: { label: 'Thu sổ quỹ', color: 'var(--chart-2)' },
  outflowVnd: { label: 'Chi vận hành', color: 'var(--chart-5)' },
} satisfies ChartConfig;

const REVENUE_COLORS: Record<string, string> = {
  rent: 'var(--chart-1)',
  electricity: 'var(--chart-3)',
  water: 'var(--chart-4)',
  services: 'var(--chart-2)',
  'service-0': 'var(--chart-5)',
  'service-1': 'var(--chart-2)',
  'service-2': 'var(--chart-3)',
};

const REVENUE_SHORT_LABELS: Record<string, string> = {
  rent: 'Thuê phòng',
  electricity: 'Tiền điện',
  water: 'Tiền nước',
  services: 'Dịch vụ',
};

const ROOM_STATUS_META: Record<
  'occupied' | 'available' | 'maintenance',
  { label: string; tone: StatusTone }
> = {
  occupied: { label: 'Đang thuê', tone: 'occupied' },
  available: { label: 'Trống', tone: 'vacant' },
  maintenance: { label: 'Bảo trì', tone: 'maintenance' },
};


export function ReportsPage() {
  const [period, setPeriod] = useMonthSelection();

  const [report, setReport] = React.useState<ApiMonthlyReportResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{ status?: number; message: string } | null>(null);
  const [exportingFormat, setExportingFormat] = React.useState<'csv' | 'pdf' | null>(null);

  const activeFilters = React.useMemo(() => monthDateRange(period), [period]);
  const requestId = React.useRef(0);

  const hasLoadedRef = React.useRef(false);

  const loadReport = React.useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);

      try {
        const data = await fetchMonthlyReportApi(activeFilters);
        if (id !== requestId.current) return;
        setReport(data);
        hasLoadedRef.current = true;
      } catch (err) {
        if (id !== requestId.current) return;
        const status = err instanceof ReportsApiError ? err.status : undefined;
        const message =
          err instanceof Error ? err.message : 'Không thể tải báo cáo quản trị.';
        setError({ ...(status !== undefined ? { status } : {}), message });
        if (mode === 'refresh') {
          toast.add({
            title: 'Tải lại thất bại',
            description: message,
            type: 'error',
          });
        }
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [activeFilters],
  );

  React.useEffect(() => {
    void loadReport(hasLoadedRef.current ? 'refresh' : 'initial');
    return () => { requestId.current += 1; };
  }, [loadReport]);

  const handleExportCsv = async () => {
    setExportingFormat('csv');
    try {
      const { filename } = await downloadReportCsvApi(activeFilters);
      toast.add({
        title: 'Đã xuất file báo cáo CSV',
        description: `Tệp ${filename} sẵn sàng mở bằng Excel.`,
        type: 'success',
      });
    } catch (err) {
      toast.add({
        title: 'Xuất CSV thất bại',
        description: err instanceof Error ? err.message : 'Không thể xuất file CSV.',
        type: 'error',
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdf = async () => {
    setExportingFormat('pdf');
    try {
      const payload = await fetchReportPdfPayloadApi(activeFilters);
      const opened = openPrintableReportPdf(payload);
      if (!opened) {
        toast.add({
          title: 'Trình duyệt chặn cửa sổ in',
          description: 'Vui lòng cho phép mở cửa sổ mới để in hoặc lưu PDF báo cáo.',
          type: 'error',
        });
      } else {
        toast.add({
          title: 'Đã tạo bản in PDF báo cáo',
          description: 'Chọn "Lưu dưới dạng PDF" trong hộp thoại in.',
          type: 'success',
        });
      }
    } catch (err) {
      toast.add({
        title: 'Xuất PDF thất bại',
        description: err instanceof Error ? err.message : 'Không thể tạo bản in PDF.',
        type: 'error',
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const reconSeries = (report?.billingReconciliation ?? []).filter((item) => matchesMonth(item.monthKey, period));
  const cashFlowSeries = (report?.cashFlow ?? []).filter((item) => matchesMonth(item.monthKey, period));
  const utilitySeries = (report?.utilityConsumption.series ?? []).filter((item) => matchesMonth(item.monthKey, period));

  const roomRows = report?.roomBreakdown ?? [];
  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: visibleRooms,
    setPage,
  } = usePagination(roomRows, 8);

  const revenueSlices: DonutSliceItem[] = React.useMemo(
    () =>
      (report?.revenueBreakdown ?? []).map((item) => ({
        key: item.key,
        label: item.label,
        shortLabel: REVENUE_SHORT_LABELS[item.key] ?? item.label,
        value: item.amountVnd,
        fill: REVENUE_COLORS[item.key] ?? 'var(--chart-1)',
      })),
    [report],
  );

  // Chặn 403 rõ ràng nếu role không phải Admin
  if (!loading && error?.status === 403) {
    return (
      <Alert variant="destructive" className="max-w-xl">
        <ShieldAlert aria-hidden="true" />
        <AlertTitle>Không có quyền truy cập báo cáo quản trị</AlertTitle>
        <AlertDescription>
          <p>{error.message}</p>
          <Link
            to="/admin/rooms"
            className="mt-1 inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
          >
            Quay lại Phòng &amp; sơ đồ <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-end gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            isDisabled={loading || exportingFormat !== null || !report || Boolean(error)}
            onClick={() => void handleExportCsv()}
          >
            {exportingFormat === 'csv' ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <FileSpreadsheet aria-hidden="true" className="size-4" />
            )}
            Xuất Excel (CSV)
          </Button>
          <Button
            size="sm"
            isDisabled={loading || exportingFormat !== null || !report || Boolean(error)}
            onClick={() => void handleExportPdf()}
          >
            {exportingFormat === 'pdf' ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Download aria-hidden="true" className="size-4" />
            )}
            Tải báo cáo PDF
          </Button>
        </div>
      </div>

      <MonthFilter value={period} monthKeys={report?.filterOptions.monthKeys ?? []} onChange={setPeriod} />

      {/* Trạng thái lỗi — dùng Alert chuẩn */}
      {error && !loading && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không thể tải dữ liệu báo cáo</AlertTitle>
          <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-3">
            <span>{error.message}</span>
            <Button variant="outline" size="sm" onClick={() => void loadReport('initial')}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Trạng thái tải Skeleton */}
      {loading && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-[112px] w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-[88px] w-full rounded-xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-[320px] w-full rounded-xl" />
            <Skeleton className="h-[320px] w-full rounded-xl" />
          </div>
        </div>
      )}

      {/* Nội dung báo cáo thật */}
      {!loading && !error && report && (
        <>
          {/* Hàng KPI 1: Lấp đầy, Lập hóa đơn, Đã phân bổ & Thực thu, Công nợ */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="gap-2 py-4 shadow-none">
              <CardHeader className="gap-1 px-5">
                <CardDescription>Tỷ lệ lấp đầy</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {report.occupancy.occupancyRatePct.toFixed(1)}%
                </CardTitle>
              </CardHeader>
            </Card>

            <Card className="gap-2 py-4 shadow-none">
              <CardHeader className="gap-1 px-5">
                <CardDescription>Tổng lập hóa đơn</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatVnd(report.financials.invoicedVnd)}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card className="gap-2 py-4 shadow-none">
              <CardHeader className="gap-1 px-5">
                <CardDescription>Đã phân bổ hóa đơn</CardDescription>
                <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
                  {formatVnd(report.financials.allocatedCollectionsVnd)}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card className="gap-2 py-4 shadow-none">
              <CardHeader className="gap-1 px-5">
                <CardDescription>Công nợ tồn đọng</CardDescription>
                <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
                  {formatVnd(report.financials.outstandingVnd)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {/* Hàng KPI 2: Dải tóm tắt Sổ quỹ & Điện/Nước */}
          <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground">Thu sổ quỹ (không tính cọc)</p>
              <p className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                {formatVnd(report.financials.cashInflowVnd)}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground">Chi vận hành &amp; sửa chữa</p>
              <p className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                {formatVnd(report.financials.cashOutflowVnd)}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground">Dòng tiền ròng</p>
              <p
                className={`mt-1 text-lg font-semibold tabular-nums ${
                  report.financials.netCashVnd >= 0
                    ? 'text-[var(--status-occupied)]'
                    : 'text-[var(--status-overdue)]'
                }`}
              >
                {formatVnd(report.financials.netCashVnd)}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground">Điện / Nước thủ công</p>
              <p className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                {formatNumber(report.utilityConsumption.totalElectricityKwh)} kWh ·{' '}
                {formatNumber(report.utilityConsumption.totalWaterCubicMeters)} m³
              </p>
            </div>
          </div>


          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b py-3.5"><CardTitle>Chi vận hành</CardTitle></CardHeader>
              <CardContent className="px-5 py-4">
                <dl className="space-y-3">
                  {report.financials.expenseBreakdown.map(({ label, amountVnd }) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt>{label}</dt><dd className="shrink-0 tabular-nums">{formatVnd(amountVnd)}</dd>
                    </div>
                  ))}
                  {report.financials.expenseBreakdown.length === 0 && (
                    <div><dt className="text-muted-foreground">Chưa ghi nhận khoản chi.</dt><dd className="sr-only">0 đ</dd></div>
                  )}
                  <div className="flex justify-between gap-4 border-t pt-3 font-semibold">
                    <dt>Tổng chi vận hành</dt><dd>{formatVnd(report.financials.cashOutflowVnd)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b py-3.5"><CardTitle>Tiền cọc</CardTitle></CardHeader>
              <CardContent className="px-5 py-4">
                <dl className="space-y-3">
                  <div className="flex justify-between gap-4">
                    <dt>Thu cọc</dt><dd>{formatVnd(report.financials.depositReceivedVnd)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Hoàn cọc</dt><dd>{formatVnd(report.financials.depositRefundedVnd)}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-t pt-3 font-semibold">
                    <dt>Chênh lệch thu – hoàn cọc</dt>
                    <dd>{formatVnd(report.financials.depositReceivedVnd - report.financials.depositRefundedVnd)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>

          {/* Biểu đồ hàng 1: Đối soát Phát hành vs Đã phân bổ + Cơ cấu loại phí */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Đối soát Phát hành vs Đã phân bổ</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-5">
                <BillingReconciliationChart
                  data={reconSeries}
                  showToolbar={false}
                  heightClassName="h-[250px]"
                />
              </CardContent>
            </Card>

            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Cơ cấu hóa đơn theo loại phí</CardTitle>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Tổng {formatVnd(report.financials.invoicedVnd)}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-center p-5">
                <ActiveDonutChart
                  items={revenueSlices}
                  config={revenueChartConfig}
                  centerLabel="Loại phí"
                  formatValue={(val) => formatVnd(val)}
                  formatCenterValue={(item, total) =>
                    total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
                  }
                />
              </CardContent>
            </Card>
          </div>

          {/* Biểu đồ hàng 2: Dòng tiền Thu–Chi sổ quỹ + Điện/Nước thủ công */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Dòng tiền Thu – Chi sổ quỹ</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-5">
                <MonthlyDualBarChart
                  data={cashFlowSeries}
                  primaryKey="inflowVnd"
                  secondaryKey="outflowVnd"
                  config={cashFlowChartConfig}
                  showToolbar={false}
                  heightClassName="h-[250px]"
                />
              </CardContent>
            </Card>

            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Tiêu thụ Điện &amp; Nước thủ công</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-5">
                <UtilityConsumptionChart data={utilitySeries} showMonthNavigation={false} showControls={false} />
              </CardContent>
            </Card>
          </div>

          {/* Bảng chi tiết theo phòng */}
          <Card className="gap-0 py-0 shadow-none">
            <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Tổng hợp theo phòng</CardTitle>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {roomRows.length} phòng trong phạm vi lọc
                </span>
              </div>
            </CardHeader>
            <CardContent className="px-5 pt-1 pb-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-0">Phòng</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Lập hóa đơn</TableHead>
                      <TableHead className="text-right">Đã phân bổ</TableHead>
                      <TableHead className="text-right">Còn nợ</TableHead>
                      <TableHead className="text-right">Điện (kWh)</TableHead>
                      <TableHead className="pr-0 text-right">Nước (m³)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRooms.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-sm text-muted-foreground"
                        >
                          Chưa có dữ liệu phòng phù hợp với bộ lọc hiện tại.
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleRooms.map((row) => {
                        const statusMeta = ROOM_STATUS_META[row.occupancyStatus];
                        return (
                          <TableRow key={row.roomId}>
                            <TableCell className="pl-0 font-medium text-foreground">
                              {row.roomCode}
                              <span className="ml-2 text-xs font-normal text-muted-foreground">
                                Tầng {row.floor}
                              </span>
                            </TableCell>
                            <TableCell>
                              <StatusIndicator tone={statusMeta.tone} label={statusMeta.label} />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatVnd(row.invoicedVnd)}
                            </TableCell>
                            <TableCell className="text-right text-[var(--status-occupied)] tabular-nums">
                              {formatVnd(row.allocatedVnd)}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums ${
                                row.outstandingVnd > 0
                                  ? 'font-medium text-[var(--status-overdue)]'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {formatVnd(row.outstandingVnd)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatNumber(row.electricityKwh)}
                            </TableCell>
                            <TableCell className="pr-0 text-right tabular-nums">
                              {formatNumber(row.waterCubicMeters)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              {roomRows.length > 0 && (
                <TablePagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  itemLabel="phòng"
                  onPageChange={setPage}
                />
              )}
            </CardContent>
          </Card>

        </>
      )}
    </div>
  );
}
