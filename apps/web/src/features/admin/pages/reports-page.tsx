import * as React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Download,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import {
  ActiveDonutChart,
  type DonutSliceItem,
} from '@/features/admin/components/active-donut-chart';
import { AuditLogsPanel } from '@/features/admin/components/audit-logs-panel';
import { BillingReconciliationChart } from '@/features/admin/components/billing-reconciliation-chart';
import {
  formatMonthRangeLabel,
  MonthWindowNav,
  useMonthWindow,
} from '@/features/admin/components/month-window-nav';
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
  type ApiReportFilters,
} from '@/features/admin/lib/reports-api';

const ALL_OPTION = '__all__';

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

const MODULE_LINKS = [
  { title: 'Phòng', path: '/admin/rooms' },
  { title: 'Chỉ số điện nước', path: '/admin/meter-readings' },
  { title: 'Hóa đơn & thu phí', path: '/admin/invoices' },
  { title: 'Công nợ', path: '/admin/debts' },
  { title: 'Sổ quỹ thu chi', path: '/admin/cash-ledger' },
] as const;

export function ReportsPage() {
  const [activeTab, setActiveTab] = React.useState<'overview' | 'audit'>('overview');
  const [fromDate, setFromDate] = React.useState<string | null>(null);
  const [toDate, setToDate] = React.useState<string | null>(null);
  const [floorFilter, setFloorFilter] = React.useState(ALL_OPTION);
  const [roomFilter, setRoomFilter] = React.useState(ALL_OPTION);

  const [report, setReport] = React.useState<ApiMonthlyReportResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<{ status?: number; message: string } | null>(null);
  const [exportingFormat, setExportingFormat] = React.useState<'csv' | 'pdf' | null>(null);

  const activeFilters = React.useMemo<ApiReportFilters>(
    () => ({
      from: fromDate ?? undefined,
      to: toDate ?? undefined,
      floor: floorFilter !== ALL_OPTION ? Number(floorFilter) : undefined,
      roomId: roomFilter !== ALL_OPTION ? roomFilter : undefined,
    }),
    [fromDate, toDate, floorFilter, roomFilter],
  );

  const hasActiveFilter = Boolean(
    fromDate || toDate || floorFilter !== ALL_OPTION || roomFilter !== ALL_OPTION,
  );

  const hasLoadedRef = React.useRef(false);

  const loadReport = React.useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const data = await fetchMonthlyReportApi(activeFilters);
        setReport(data);
        hasLoadedRef.current = true;
      } catch (err) {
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
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeFilters],
  );

  React.useEffect(() => {
    void loadReport(hasLoadedRef.current ? 'refresh' : 'initial');
  }, [loadReport]);

  const handleFloorChange = (value: string) => {
    setFloorFilter(value);
    if (value !== ALL_OPTION && roomFilter !== ALL_OPTION && report) {
      const selectedRoom = report.filterOptions.rooms.find((r) => r.id === roomFilter);
      if (selectedRoom && String(selectedRoom.floor) !== value) {
        setRoomFilter(ALL_OPTION);
      }
    }
  };

  const handleResetFilters = () => {
    setFromDate(null);
    setToDate(null);
    setFloorFilter(ALL_OPTION);
    setRoomFilter(ALL_OPTION);
  };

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

  const reconSeries = report?.billingReconciliation ?? [];
  const {
    visibleData: visibleReconSeries,
    canPrev: canPrevRecon,
    canNext: canNextRecon,
    goPrev: goPrevRecon,
    goNext: goNextRecon,
  } = useMonthWindow(reconSeries, 6);
  const reconRangeLabel = formatMonthRangeLabel(visibleReconSeries);

  const cashFlowSeries = report?.cashFlow ?? [];
  const {
    visibleData: visibleCashSeries,
    canPrev: canPrevCash,
    canNext: canNextCash,
    goPrev: goPrevCash,
    goNext: goNextCash,
  } = useMonthWindow(cashFlowSeries, 6);
  const cashRangeLabel = formatMonthRangeLabel(visibleCashSeries);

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

  const visibleRoomOptions = React.useMemo(() => {
    const rooms = report?.filterOptions.rooms ?? [];
    if (floorFilter === ALL_OPTION) return rooms;
    return rooms.filter((r) => String(r.floor) === floorFilter);
  }, [report, floorFilter]);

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
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Báo cáo quản trị{report ? ` · ${report.facility.name}` : ''}
            </h2>
            <Badge variant="outline">Chỉ Admin</Badge>
          </div>
          {report?.facility.address && (
            <p className="text-sm text-muted-foreground">{report.facility.address}</p>
          )}
        </div>

        {activeTab === 'overview' && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              isDisabled={loading || refreshing}
              onClick={() => void loadReport('refresh')}
            >
              {refreshing ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RefreshCw aria-hidden="true" className="size-4" />
              )}
              Làm mới
            </Button>
            <Button
              variant="outline"
              size="sm"
              isDisabled={loading || exportingFormat !== null || !report}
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
              isDisabled={loading || exportingFormat !== null || !report}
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
        )}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as 'overview' | 'audit')}
        className="space-y-5"
      >
        <TabsList variant="line" className="border-b border-border pb-1">
          <TabsTrigger value="overview">Tổng quan tài chính &amp; vận hành</TabsTrigger>
          <TabsTrigger value="audit">Nhật ký kiểm toán (Audit)</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-5">
      {/* Bộ lọc thời gian / tầng / phòng — dùng DatePicker, Select, Label chuẩn từ AGENTS.md */}
      <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_160px_190px_auto] lg:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="report-from" className="text-xs text-muted-foreground">
            Từ ngày
          </Label>
          <DatePicker
            id="report-from"
            value={fromDate}
            onChange={setFromDate}
            placeholder="Chọn từ ngày"
            clearable
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-to" className="text-xs text-muted-foreground">
            Đến ngày
          </Label>
          <DatePicker
            id="report-to"
            value={toDate}
            onChange={setToDate}
            placeholder="Chọn đến ngày"
            clearable
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-floor" className="text-xs text-muted-foreground">
            Tầng
          </Label>
          <Select value={floorFilter} onValueChange={handleFloorChange}>
            <SelectTrigger id="report-floor">
              <SelectValue placeholder="Tất cả tầng" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_OPTION}>Tất cả tầng</SelectItem>
              {(report?.filterOptions.floors ?? []).map((floor) => (
                <SelectItem key={floor} value={String(floor)}>
                  Tầng {floor}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-room" className="text-xs text-muted-foreground">
            Phòng
          </Label>
          <Select value={roomFilter} onValueChange={setRoomFilter}>
            <SelectTrigger id="report-room">
              <SelectValue placeholder="Tất cả phòng" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_OPTION}>Tất cả phòng</SelectItem>
              {visibleRoomOptions.map((room) => (
                <SelectItem key={room.id} value={room.id}>
                  {room.code} (Tầng {room.floor})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex h-9 items-center">
          {hasActiveFilter && (
            <Button variant="ghost" className="h-9" onClick={handleResetFilters}>
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Đặt lại
            </Button>
          )}
        </div>
      </div>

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
            {Array.from({ length: 8 }).map((_, idx) => (
              <Skeleton key={idx} className="h-[132px] w-full rounded-xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-[320px] w-full rounded-xl" />
            <Skeleton className="h-[320px] w-full rounded-xl" />
          </div>
        </div>
      )}

      {/* Nội dung báo cáo thật */}
      {!loading && report && (
        <>
          {/* Lưới 8 ô KPI bằng nhau (2 hàng × 4 cột), nhấn mạnh Tiền lời & Công nợ */}
          <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* 1. Tiền lời (ô quan trọng nhất) */}
            <Card
              className={`flex h-full flex-col justify-between gap-3 py-4 shadow-none ${
                report.financials.netCashVnd >= 0
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : 'border-rose-300 bg-rose-50/40'
              }`}
            >
              <CardHeader className="gap-1.5 px-5">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription className="font-medium text-foreground/80">
                    Tiền lời (Lợi nhuận)
                  </CardDescription>
                  <Badge
                    variant={report.financials.netCashVnd >= 0 ? 'secondary' : 'destructive'}
                    className="text-[11px]"
                  >
                    {report.financials.netCashVnd >= 0 ? 'Lãi thực tế' : 'Đang âm'}
                  </Badge>
                </div>
                <CardTitle
                  className={`text-2xl font-bold tabular-nums ${
                    report.financials.netCashVnd >= 0
                      ? 'text-[var(--status-occupied)]'
                      : 'text-[var(--status-overdue)]'
                  }`}
                >
                  {formatVnd(report.financials.netCashVnd)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p>Tổng thu trừ tổng chi thực tế</p>
                <Link
                  to="/admin/cash-ledger"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Sổ quỹ thu chi <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 2. Tổng tiền thu */}
            <Card className="flex h-full flex-col justify-between gap-3 py-4 shadow-none">
              <CardHeader className="gap-1.5 px-5">
                <CardDescription>Tổng tiền thu (trừ cọc)</CardDescription>
                <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
                  {formatVnd(report.financials.cashInflowVnd)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p className="tabular-nums">
                  {report.financials.depositExcludedVnd > 0
                    ? `Tiền cọc giữ hộ: ${formatVnd(report.financials.depositExcludedVnd)}`
                    : 'Gồm tiền phòng, hóa đơn & thu khác'}
                </p>
                <Link
                  to="/admin/cash-ledger"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Xem khoản thu <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 3. Tổng tiền chi */}
            <Card className="flex h-full flex-col justify-between gap-3 py-4 shadow-none">
              <CardHeader className="gap-1.5 px-5">
                <CardDescription>Tổng tiền chi</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatVnd(report.financials.cashOutflowVnd)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p className="tabular-nums">
                  Trong đó sửa chữa: {formatVnd(report.financials.repairExpenseVnd)}
                </p>
                <Link
                  to="/admin/cash-ledger"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Xem khoản chi <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 4. Công nợ chưa thu (nhấn mạnh khi còn nợ) */}
            <Card
              className={`flex h-full flex-col justify-between gap-3 py-4 shadow-none ${
                report.financials.outstandingVnd > 0
                  ? 'border-rose-300/80 bg-rose-50/35'
                  : ''
              }`}
            >
              <CardHeader className="gap-1.5 px-5">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription className="font-medium text-foreground/80">
                    Công nợ chưa thu
                  </CardDescription>
                  {report.financials.overdueInvoiceCount > 0 && (
                    <Badge variant="destructive" className="text-[11px]">
                      {report.financials.overdueInvoiceCount} quá hạn
                    </Badge>
                  )}
                </div>
                <CardTitle
                  className={`text-2xl font-bold tabular-nums ${
                    report.financials.outstandingVnd > 0
                      ? 'text-[var(--status-overdue)]'
                      : 'text-foreground'
                  }`}
                >
                  {formatVnd(report.financials.outstandingVnd)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p className="tabular-nums">
                  {report.financials.overdueInvoiceCount > 0
                    ? `Quá hạn: ${formatVnd(report.financials.overdueVnd)}`
                    : 'Không có hóa đơn quá hạn'}
                </p>
                <Link
                  to="/admin/debts"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Xem công nợ <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 5. Tỷ lệ lấp đầy */}
            <Card className="flex h-full flex-col justify-between gap-3 py-4 shadow-none">
              <CardHeader className="gap-1.5 px-5">
                <CardDescription>Tỷ lệ lấp đầy</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {report.occupancy.occupancyRatePct.toFixed(1)}%
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p className="tabular-nums">
                  {report.occupancy.occupiedRooms}/{report.occupancy.totalRooms} phòng · Trống{' '}
                  {report.occupancy.availableRooms} · Bảo trì {report.occupancy.maintenanceRooms}
                </p>
                <Link
                  to="/admin/rooms"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Phòng &amp; sơ đồ <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 6. Tổng tiền hóa đơn */}
            <Card className="flex h-full flex-col justify-between gap-3 py-4 shadow-none">
              <CardHeader className="gap-1.5 px-5">
                <CardDescription>Tổng tiền hóa đơn</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatVnd(report.financials.invoicedVnd)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p className="tabular-nums">
                  {report.financials.invoiceCount} hóa đơn đã phát hành
                </p>
                <Link
                  to="/admin/invoices"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Hóa đơn &amp; thu phí <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 7. Tiền hóa đơn đã thu */}
            <Card className="flex h-full flex-col justify-between gap-3 py-4 shadow-none">
              <CardHeader className="gap-1.5 px-5">
                <CardDescription>Tiền hóa đơn đã thu</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatVnd(report.financials.allocatedCollectionsVnd)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p className="tabular-nums">
                  Đạt {report.financials.collectionRatePct.toFixed(1)}% tổng hóa đơn
                  {report.financials.pendingExcessVnd > 0
                    ? ` · Dư ${formatVnd(report.financials.pendingExcessVnd)}`
                    : ''}
                </p>
                <Link
                  to="/admin/invoices"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Chi tiết thu phí <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>

            {/* 8. Điện & Nước tiêu thụ */}
            <Card className="flex h-full flex-col justify-between gap-3 py-4 shadow-none">
              <CardHeader className="gap-1.5 px-5">
                <CardDescription>Điện &amp; Nước tiêu thụ</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {formatNumber(report.utilityConsumption.totalElectricityKwh)} kWh ·{' '}
                  {formatNumber(report.utilityConsumption.totalWaterCubicMeters)} m³
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 px-5 text-xs text-muted-foreground">
                <p>Tổng chỉ số đã ghi trong kỳ</p>
                <Link
                  to="/admin/meter-readings"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Chỉ số điện nước <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Biểu đồ hàng 1: Đối soát Phát hành vs Đã phân bổ + Cơ cấu loại phí */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="gap-0 py-0 shadow-none">
              <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">Đối soát Phát hành vs Đã phân bổ</CardTitle>
                  <MonthWindowNav
                    rangeLabel={reconRangeLabel}
                    canPrev={canPrevRecon}
                    canNext={canNextRecon}
                    onPrev={goPrevRecon}
                    onNext={goNextRecon}
                  />
                </div>
              </CardHeader>
              <CardContent className="p-5">
                <BillingReconciliationChart
                  data={visibleReconSeries}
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
                  <MonthWindowNav
                    rangeLabel={cashRangeLabel}
                    canPrev={canPrevCash}
                    canNext={canNextCash}
                    onPrev={goPrevCash}
                    onNext={goNextCash}
                  />
                </div>
              </CardHeader>
              <CardContent className="p-5">
                <MonthlyDualBarChart
                  data={visibleCashSeries}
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
                <UtilityConsumptionChart data={report.utilityConsumption.series} />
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

          {/* Liên kết nhanh phân hệ */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Đi tới phân hệ chi tiết:</span>
            {MODULE_LINKS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {item.title}
                <ArrowRight aria-hidden="true" className="size-3" />
              </Link>
            ))}
          </div>
        </>
      )}
        </TabsContent>

        <TabsContent value="audit">
          <AuditLogsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
