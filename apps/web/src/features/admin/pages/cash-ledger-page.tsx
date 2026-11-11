import * as React from 'react';
import { FileText } from 'lucide-react';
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
import { MonthlyDualBarChart } from '@/features/admin/components/monthly-dual-bar-chart';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import {
  CASH_FLOW_MONTHLY_SERIES,
  CASH_LEDGER_SAMPLE_ITEMS,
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
  const [filter, setFilter] = React.useState<LedgerFilter>('all');

  const totalInVnd = CASH_LEDGER_SAMPLE_ITEMS.filter((e) => e.direction === 'in').reduce(
    (sum, e) => sum + e.amountVnd,
    0,
  );
  const totalOutVnd = CASH_LEDGER_SAMPLE_ITEMS.filter((e) => e.direction === 'out').reduce(
    (sum, e) => sum + e.amountVnd,
    0,
  );
  const netCashFlowVnd = totalInVnd - totalOutVnd;

  const filteredEntries = React.useMemo(
    () =>
      filter === 'all'
        ? CASH_LEDGER_SAMPLE_ITEMS
        : CASH_LEDGER_SAMPLE_ITEMS.filter((entry) => entry.direction === filter),
    [filter],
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
      </div>

      <SampleDataNotice context="B09 / FR.09.4.1 · Sổ quỹ thu chi" />

            <div className="grid gap-6 xl:grid-cols-12">
              <Card className="flex flex-col shadow-none xl:col-span-5">
                <CardHeader className="border-b border-border pb-4">
                  <CardTitle className="text-base">Cơ cấu thu chi các bút toán gần đây</CardTitle>
                  <CardDescription className="tabular-nums">
                    Tổng hợp từ {CASH_LEDGER_SAMPLE_ITEMS.length} bút toán thu tiền và chi vận hành gần nhất.
                  </CardDescription>
                </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-6">
                    <ActiveDonutChart
                      items={summarySlices}
                      config={cashSummaryChartConfig}
                      centerLabel="Thu / Chi"
                      formatValue={(val) => formatVnd(val)}
                      formatCenterValue={(item, total) =>
                        total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
                      }
                    />
                    <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                      <span className="text-muted-foreground">Chênh lệch thu - chi ròng</span>
                      <span
                        className={cn(
                          'font-semibold tabular-nums',
                          netCashFlowVnd >= 0
                            ? 'text-[var(--status-occupied)]'
                            : 'text-[var(--status-overdue)]',
                        )}
                      >
                        {formatSignedVnd(netCashFlowVnd, netCashFlowVnd >= 0 ? 'in' : 'out')}
                      </span>
                    </div>
                  </CardContent>
              </Card>

                  <Card className="shadow-none xl:col-span-7">
                    <CardHeader className="border-b border-border pb-4">
                      <CardTitle className="text-base">Dòng tiền Thu - Chi theo tháng</CardTitle>
                      <CardDescription>
                        So sánh tổng thu và tổng chi thực tế qua từng chu kỳ 6 tháng (bấm mũi tên để xem các tháng trước).
                      </CardDescription>
                    </CardHeader>
                      <CardContent className="pt-6">
                        <MonthlyDualBarChart
                          data={CASH_FLOW_MONTHLY_SERIES}
                          primaryKey="inflowVnd"
                          secondaryKey="outflowVnd"
                          config={cashFlowBarConfig}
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
                  <CardContent className="pt-2">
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
                          {
                            pagedEntries.map((entry) => (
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
                                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground/80">
                                            <FileText aria-hidden="true" className="size-3.5 text-muted-foreground" />
                                            {entry.evidenceCode}
                                          </span>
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
    </div>
                      );
}
