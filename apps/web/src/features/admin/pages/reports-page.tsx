import * as React from 'react';
import { ArrowRight, Download, FileSpreadsheet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import { ActiveDonutChart, type DonutSliceItem } from '@/features/admin/components/active-donut-chart';
import { BillingReconciliationChart } from '@/features/admin/components/billing-reconciliation-chart';
import {
  formatMonthRangeLabel,
  MonthWindowNav,
  useMonthWindow,
} from '@/features/admin/components/month-window-nav';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import {
  BILLING_RECONCILIATION_SERIES,
  FACILITY_SUMMARY,
  REVENUE_BREAKDOWN_DATA,
} from '@/features/admin/data/sample-portal-data';
import { formatVnd } from '@/features/admin/lib/format';

const revenueChartConfig = {
  rent: { label: 'Tiền thuê phòng', color: 'var(--chart-1)' },
  electricity: { label: 'Tiền điện', color: 'var(--chart-3)' },
  water: { label: 'Tiền nước', color: 'var(--chart-4)' },
  services: { label: 'Dịch vụ & phụ thu', color: 'var(--chart-2)' },
} satisfies ChartConfig;

const MODULE_LINKS = [
  {
    title: 'Ma trận phòng',
    description: 'Mặt bằng tầng/phòng và 5 trạng thái vận hành (chờ triển khai chi tiết)',
    path: '/admin/room-matrix',
  },
  {
    title: 'Chỉ số điện nước',
    description: 'Biểu đồ đường sản lượng điện/nước 6 tháng & bảng chỉ số thủ công',
    path: '/admin/meter-readings',
  },
  {
    title: 'Hóa đơn & thu phí',
    description: 'Đối soát hóa đơn phát hành theo từng phòng & ghi nhận thu thủ công',
    path: '/admin/invoices',
  },
  {
    title: 'Công nợ',
    description: 'Theo dõi hóa đơn còn nợ, quá hạn và lịch nhắc nợ gốc',
    path: '/admin/debts',
  },
  {
    title: 'Sổ quỹ thu chi',
    description: 'Sổ thu chi chi tiết kèm chứng từ đối soát thủ công',
    path: '/admin/cash-ledger',
  },
] as const;

const REVENUE_SHORT_LABELS: Record<string, string> = {
  rent: 'Thuê phòng',
  electricity: 'Tiền điện',
  water: 'Tiền nước',
  services: 'Dịch vụ',
};

export function ReportsPage() {
  const [exportNote, setExportNote] = React.useState<string | null>(null);
  React.useEffect(() => { if (!exportNote) return; const timer = window.setTimeout(() => setExportNote(null), 3000); return () => window.clearTimeout(timer); }, [exportNote]);
  const {
    visibleData: visibleReconSeries,
    canPrev: canPrevRecon,
    canNext: canNextRecon,
    goPrev: goPrevRecon,
    goNext: goNextRecon,
  } = useMonthWindow(BILLING_RECONCILIATION_SERIES, 6);
  const reconRangeLabel = formatMonthRangeLabel(visibleReconSeries);

  const revenueSlices: DonutSliceItem[] = REVENUE_BREAKDOWN_DATA.map((item) => ({
    key: item.key,
    label: item.label,
    shortLabel: REVENUE_SHORT_LABELS[item.key] ?? item.label,
    value: item.amountVnd,
    fill: item.fill,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Báo cáo Tổng hợp Vận hành & Tài chính · {FACILITY_SUMMARY.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            Tổng hợp tình trạng lấp đầy, hóa đơn, thực thu và công nợ của cơ sở duy nhất ({FACILITY_SUMMARY.quarterLabel} · chỉ dành cho admin).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setExportNote(
                'Xuất Excel báo cáo tháng cần kết nối API /api/v2/export-jobs và worker xử lý file.',
              )
            }
          >
            <FileSpreadsheet aria-hidden="true" className="size-4" />
            Xuất file Excel
          </Button>
          <Button
            size="sm"
            onClick={() =>
              setExportNote(
                'Tải báo cáo PDF cần kết nối dịch vụ xuất PDF phía backend trước khi sinh tài liệu thật.',
              )
            }
          >
            <Download aria-hidden="true" className="size-4" />
            Tải báo cáo PDF
          </Button>
        </div>
      </div>

      {exportNote && (
        <p role="status" className="rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground">
          {exportNote}
        </p>
      )}

      <SampleDataNotice context="A11 · Báo cáo tổng hợp (admin-only)" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tỷ lệ lấp đầy</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {FACILITY_SUMMARY.occupancyRatePercent.toFixed(1)}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p className="tabular-nums">
              {FACILITY_SUMMARY.occupiedAndReservedRooms}/{FACILITY_SUMMARY.totalRooms} phòng · {FACILITY_SUMMARY.occupancyDeltaLabel}
            </p>
            <Link
              to="/admin/room-matrix"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Xem Ma trận phòng <ArrowRight aria-hidden="true" className="size-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng lập hóa đơn ({FACILITY_SUMMARY.periodLabel})</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatVnd(FACILITY_SUMMARY.totalBilledVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p>Phát hành cho {FACILITY_SUMMARY.totalRooms} phòng trong cơ sở</p>
            <Link
              to="/admin/invoices"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Xem Hóa đơn & thu phí <ArrowRight aria-hidden="true" className="size-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Thực thu ngân quỹ</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
              {formatVnd(FACILITY_SUMMARY.totalCollectedVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p className="tabular-nums">
              Tiến độ thu ngân {FACILITY_SUMMARY.collectionRatePercent}% (thu thủ công)
            </p>
            <Link
              to="/admin/cash-ledger"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Xem Sổ quỹ thu chi <ArrowRight aria-hidden="true" className="size-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Công nợ tồn đọng</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
              {formatVnd(FACILITY_SUMMARY.totalOutstandingVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p>1 hóa đơn quá hạn cần xử lý (P.302)</p>
            <Link
              to="/admin/debts"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Xem Công nợ <ArrowRight aria-hidden="true" className="size-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Đối soát Phát hành vs Thực thu</CardTitle>
              <MonthWindowNav
                rangeLabel={reconRangeLabel}
                canPrev={canPrevRecon}
                canNext={canNextRecon}
                onPrev={goPrevRecon}
                onNext={goNextRecon}
              />
            </div>
            <CardDescription>
              Chu kỳ 6 tháng · tỷ lệ thu hồi 6 tháng cuối {FACILITY_SUMMARY.averageSixMonthRecoveryPercent}%.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <BillingReconciliationChart
              data={visibleReconSeries}
              showToolbar={false}
              heightClassName="h-[255px]"
            />
          </CardContent>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 items-center justify-between gap-2">
              <CardTitle className="text-base">Cơ cấu hóa đơn theo loại phí ({FACILITY_SUMMARY.periodLabel})</CardTitle>
            </div>
            <CardDescription>
              Chọn từng nhóm khoản thu để xem tỷ trọng trong tổng lập hóa đơn.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-center pt-0">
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

      <Card className="shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">Chi tiết theo từng phân hệ Sidebar</CardTitle>
          <CardDescription>
            Các bảng dữ liệu và biểu đồ chi tiết được tách về đúng phân hệ vận hành tương ứng.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border pt-0">
          {MODULE_LINKS.map((module) => (
            <div
              key={module.path}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5"
            >
              <div>
                <div className="text-sm font-medium text-foreground">{module.title}</div>
                <div className="text-xs text-muted-foreground">{module.description}</div>
              </div>
              <Link
                to={module.path}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Mở màn hình <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

