import * as React from 'react';
import { FileText, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ActiveDonutChart, type DonutSliceItem } from '@/features/admin/components/active-donut-chart';
import { CashEntryDialog } from '@/features/admin/components/cash-entry-dialog';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import { InlineActionFeedback } from '@/features/admin/components/inline-action-feedback';
import { MonthlyDualBarChart } from '@/features/admin/components/monthly-dual-bar-chart';
import {
  formatMonthRangeLabel,
  MonthWindowNav,
  useMonthWindow,
} from '@/features/admin/components/month-window-nav';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import {
  CASH_FLOW_MONTHLY_SERIES,
  FACILITY_SUMMARY,
} from '@/features/admin/data/sample-portal-data';
import { formatSignedVnd, formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type LedgerFilter = 'all' | 'in' | 'out';

const FILTER_OPTIONS: readonly { value: LedgerFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in', label: 'Thu tiền' },
  { value: 'out', label: 'Chi trả' },
];

const cashSummaryChartConfig = {
  inflow: { label: 'Tổng thu ghi nhận', color: 'var(--status-occupied)' },
  outflow: { label: 'Tổng chi ghi nhận', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

const cashFlowBarConfig = {
  inflowVnd: { label: 'Thu tiền', color: 'var(--status-occupied)' },
  outflowVnd: { label: 'Chi trả', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

export function CashLedgerPage() {
  const { cashLedger } = useAdminSampleStore();

  const [filter, setFilter] = React.useState<LedgerFilter>('all');
  const [entryDialogOpen, setEntryDialogOpen] = React.useState(false);
  const [previewEvidence, setPreviewEvidence] =
    React.useState<PreviewEvidenceItem | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

  const totalInVnd = React.useMemo(
    () =>
      cashLedger
        .filter((e) => e.direction === 'in')
        .reduce((sum, e) => sum + e.amountVnd, 0),
    [cashLedger],
  );
  const totalOutVnd = React.useMemo(
    () =>
      cashLedger
        .filter((e) => e.direction === 'out')
        .reduce((sum, e) => sum + e.amountVnd, 0),
    [cashLedger],
  );
  const inCount = React.useMemo(
    () => cashLedger.filter((e) => e.direction === 'in').length,
    [cashLedger],
  );
  const outCount = cashLedger.length - inCount;
  const netCashFlowVnd = totalInVnd - totalOutVnd;

  const {
    visibleData: visibleCashSeries,
    canPrev: canPrevCash,
    canNext: canNextCash,
    goPrev: goPrevCash,
    goNext: goNextCash,
  } = useMonthWindow(CASH_FLOW_MONTHLY_SERIES, 6);
  const cashRangeLabel = formatMonthRangeLabel(visibleCashSeries);

  const filteredEntries = React.useMemo(
    () =>
      filter === 'all'
        ? cashLedger
        : cashLedger.filter((entry) => entry.direction === filter),
    [cashLedger, filter],
  );

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedEntries,
    setPage,
  } = usePagination(filteredEntries, 5);

  const handleFilterChange = (nextFilter: LedgerFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const summarySlices: DonutSliceItem[] = [
    {
      key: 'inflow',
      label: 'Tổng thu ghi nhận',
      shortLabel: 'Tổng thu',
      value: totalInVnd,
      fill: 'var(--color-inflow)',
    },
    {
      key: 'outflow',
      label: 'Tổng chi ghi nhận',
      shortLabel: 'Tổng chi',
      value: totalOutVnd,
      fill: 'var(--color-outflow)',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Sổ quỹ thu chi · {FACILITY_SUMMARY.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ghi nhận thu/chi thủ công kèm chứng từ đối soát (append-only, chỉ dành cho admin).
          </p>
        </div>

        <Button type="button" size="sm" onClick={() => setEntryDialogOpen(true)}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          Ghi nhận thu / chi
        </Button>
      </div>

      <SampleDataNotice context="B09 / FR.09.4.1 · Sổ quỹ thu chi" />

      <InlineActionFeedback
        message={feedbackMessage}
        onDismiss={() => setFeedbackMessage(null)}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng thu ghi nhận</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
              {formatSignedVnd(totalInVnd, 'in')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {inCount} bút toán thu hóa đơn, tiền cọc và thu ngoài kỳ.
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng chi ghi nhận</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
              {formatSignedVnd(totalOutVnd, 'out')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {outCount} bút toán chi điện nước tòa nhà và sửa chữa.
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Chênh lệch thu - chi ròng</CardDescription>
            <CardTitle
              className={cn(
                'text-2xl tabular-nums',
                netCashFlowVnd >= 0
                  ? 'text-foreground'
                  : 'text-[var(--status-overdue)]',
              )}
            >
              {formatSignedVnd(netCashFlowVnd, netCashFlowVnd >= 0 ? 'in' : 'out')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            Tổng hợp từ {cashLedger.length} giao dịch gần nhất trên sổ quỹ.
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="flex flex-col shadow-none xl:col-span-5">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 items-center justify-between gap-2">
              <CardTitle className="text-base">Cơ cấu thu chi gần đây</CardTitle>
            </div>
            <CardDescription className="tabular-nums">
              Tỷ trọng thu chi trên {cashLedger.length} bút toán gần nhất.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-center pt-0">
            <ActiveDonutChart
              items={summarySlices}
              config={cashSummaryChartConfig}
              centerLabel="Thu / Chi"
              formatValue={(val) => formatVnd(val)}
              formatCenterValue={(item, total) =>
                total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
              }
            />
          </CardContent>
        </Card>

        <Card className="flex flex-col shadow-none xl:col-span-7">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Dòng tiền Thu - Chi theo tháng</CardTitle>
              <MonthWindowNav
                rangeLabel={cashRangeLabel}
                canPrev={canPrevCash}
                canNext={canNextCash}
                onPrev={goPrevCash}
                onNext={goNextCash}
              />
            </div>
            <CardDescription>
              So sánh tổng thu và tổng chi thực tế theo chu kỳ 6 tháng.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <MonthlyDualBarChart
              data={visibleCashSeries}
              primaryKey="inflowVnd"
              secondaryKey="outflowVnd"
              config={cashFlowBarConfig}
              showToolbar={false}
              heightClassName="h-[255px]"
            />
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Sổ Quỹ Thu - Chi Vận Hành Gần Nhất</CardTitle>
            <CardDescription>
              Các giao dịch tiền mặt, chuyển khoản và khoản chi được nhân viên xác nhận thủ công kèm chứng từ.
            </CardDescription>
          </div>
          <div
            role="group"
            aria-label="Lọc loại giao dịch sổ quỹ"
            className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
          >
            {FILTER_OPTIONS.map((option) => {
              const selected = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleFilterChange(option.value)}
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
          <Table aria-label="Bảng sổ quỹ thu chi">
            <TableHeader>
              <TableRow>
                <TableHead className="px-3">Ngày ghi nhận</TableHead>
                <TableHead>Loại giao dịch</TableHead>
                <TableHead>Danh mục chi tiết</TableHead>
                <TableHead className="text-right">Số tiền phát sinh</TableHead>
                <TableHead>Người thực hiện</TableHead>
                <TableHead className="px-3">Chứng từ đối soát</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedEntries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="px-3 py-3.5 text-muted-foreground tabular-nums">
                    {entry.occurredAt}
                  </TableCell>
                  <TableCell className="py-3.5">
                    <StatusIndicator
                      label={entry.direction === 'in' ? 'Thu tiền' : 'Chi trả'}
                      tone={entry.direction === 'in' ? 'occupied' : 'overdue'}
                    />
                  </TableCell>
                  <TableCell className="py-3.5">
                    <div className="font-medium text-foreground">{entry.description}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {entry.detail} · {entry.channelLabel}
                    </div>
                  </TableCell>
                  <TableCell
                    className={cn(
                      'py-3.5 text-right font-semibold tabular-nums',
                      entry.direction === 'in'
                        ? 'text-[var(--status-occupied)]'
                        : 'text-[var(--status-overdue)]',
                    )}
                  >
                    {formatSignedVnd(entry.amountVnd, entry.direction)}
                  </TableCell>
                  <TableCell className="py-3.5">{entry.actorName}</TableCell>
                  <TableCell className="px-3 py-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewEvidence({
                          code: entry.evidenceCode,
                          title: entry.description,
                          subtitle: `${entry.occurredAt} · ${entry.channelLabel}`,
                          previewUrl: entry.evidencePreviewUrl,
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-primary hover:underline"
                    >
                      <FileText aria-hidden="true" className="size-3.5" />
                      {entry.evidenceCode}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            startIndex={startIndex}
            endIndex={endIndex}
            itemLabel="giao dịch"
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <CashEntryDialog
        open={entryDialogOpen}
        onOpenChange={setEntryDialogOpen}
        onSaved={(msg) => {
          setFeedbackMessage(msg);
          setPage(1);
        }}
      />

      <EvidencePreviewDialog
        item={previewEvidence}
        onOpenChange={(open) => {
          if (!open) setPreviewEvidence(null);
        }}
      />
    </div>
  );
}
