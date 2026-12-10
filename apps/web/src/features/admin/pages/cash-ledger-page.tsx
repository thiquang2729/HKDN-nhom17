import * as React from 'react';
import { AlertCircle, Plus, Search } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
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
import { CashEntryDialog } from '@/features/admin/components/cash-entry-dialog';
import { MonthlyDualBarChart } from '@/features/admin/components/monthly-dual-bar-chart';
import { matchesMonth, monthDateRange, MonthFilter, useMonthSelection } from '@/features/admin/components/month-filter';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import {
  fetchCashLedgerApi,
  mapApiCashEntryToUi,
  mapApiMonthlySeriesToUi,
  type ApiCashLedgerEntry,
  type ApiCashLedgerSummary,
  type ApiMonthlyCashFlowPoint,
} from '@/features/admin/lib/cash-ledger-api';
import { formatSignedVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type LedgerFilter = 'all' | 'in' | 'out';

const FILTER_OPTIONS: readonly { value: LedgerFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in', label: 'Thu tiền' },
  { value: 'out', label: 'Chi tiền' },
];

function shortLedgerCategory(entry: ApiCashLedgerEntry) {
  const category = entry.category.toLocaleLowerCase('vi');
  if (category.includes('cọc')) return entry.direction === 'out' ? 'Trả cọc' : 'Tiền cọc phòng';
  if (entry.sourceInvoiceId || category.includes('tiền phòng') || category.includes('quyết toán')) return 'Tiền phòng';
  return entry.direction === 'in' ? 'Thu khác' : 'Chi khác';
}

const cashFlowBarConfig = {
  inflowVnd: { label: 'Thu tiền', color: 'var(--status-occupied)' },
  outflowVnd: { label: 'Chi trả', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

export function CashLedgerPage() {
  const [period, setPeriod] = useMonthSelection();
  const loadSequence = React.useRef(0);

  const [apiEntries, setApiEntries] = React.useState<ApiCashLedgerEntry[]>([]);
  const [apiSummary, setApiSummary] = React.useState<ApiCashLedgerSummary | null>(null);
  const [apiMonthlySeries, setApiMonthlySeries] = React.useState<ApiMonthlyCashFlowPoint[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [filter, setFilter] = React.useState<LedgerFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [entryDialogOpen, setEntryDialogOpen] = React.useState(false);
  const loadLiveLedger = React.useCallback(async () => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchCashLedgerApi(monthDateRange(period));
      if (sequence !== loadSequence.current) return;
      setApiEntries(res.entries);
      setApiSummary(res.summary);
      setApiMonthlySeries(res.monthlySeries);
    } catch (err) {
      if (sequence !== loadSequence.current) return;
      setApiEntries([]);
      setApiSummary(null);
      setLoadError(
        err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối máy chủ API.',
      );
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [period]);

  React.useEffect(() => {
    void loadLiveLedger();
    return () => { loadSequence.current += 1; };
  }, [loadLiveLedger]);

  const cashLedger = React.useMemo(
    () => apiEntries.map(mapApiCashEntryToUi),
    [apiEntries],
  );

  const apiEntryById = React.useMemo(
    () => new Map(apiEntries.map((item) => [item.id, item])),
    [apiEntries],
  );

  const totalInVnd = apiSummary?.totalInVnd ?? 0;
  const totalOutVnd = apiSummary?.totalOutVnd ?? 0;
  const netCashFlowVnd = apiSummary?.netCashVnd ?? 0;
  const chartSeries = React.useMemo(
    () => mapApiMonthlySeriesToUi(apiMonthlySeries.filter(point => matchesMonth(point.monthKey, period))),
    [apiMonthlySeries, period],
  );

  const filteredEntries = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cashLedger.filter((entry) => {
      if (filter !== 'all' && entry.direction !== filter) return false;
      if (!query) return true;
      return (
        entry.description.toLowerCase().includes(query) ||
        entry.detail.toLowerCase().includes(query) ||
        entry.category.toLowerCase().includes(query) ||
        entry.evidenceCode.toLowerCase().includes(query) ||
        entry.actorName.toLowerCase().includes(query)
      );
    });
  }, [cashLedger, filter, searchQuery]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedEntries,
    setPage,
  } = usePagination(filteredEntries, 6);

  const handleFilterChange = (nextFilter: LedgerFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <MonthFilter value={period} monthKeys={apiMonthlySeries.map(point => point.monthKey)}
          onChange={value => { setPeriod(value); setPage(1); }} />
          <Button type="button" size="sm" onClick={() => setEntryDialogOpen(true)}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Ghi nhận thu / chi
          </Button>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được sổ quỹ thu chi</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void loadLiveLedger()}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {(!loadError || apiSummary !== null) && (
      <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="gap-2 py-4 shadow-none">
          <CardHeader className="gap-1 px-5">
            <CardDescription>Tổng thu ghi nhận</CardDescription>
            {loading ? (
              <Skeleton className="mt-1 h-7 w-36" />
            ) : (
              <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
                {formatSignedVnd(totalInVnd, 'in')}
              </CardTitle>
            )}
          </CardHeader>
        </Card>

        <Card className="gap-2 py-4 shadow-none">
          <CardHeader className="gap-1 px-5">
            <CardDescription>Tổng chi ghi nhận</CardDescription>
            {loading ? (
              <Skeleton className="mt-1 h-7 w-36" />
            ) : (
              <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
                {formatSignedVnd(totalOutVnd, 'out')}
              </CardTitle>
            )}
          </CardHeader>
        </Card>

        <Card className="gap-2 py-4 shadow-none">
          <CardHeader className="gap-1 px-5">
            <CardDescription>Chênh lệch thu - chi ròng</CardDescription>
            {loading ? (
              <Skeleton className="mt-1 h-7 w-36" />
            ) : (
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
            )}
          </CardHeader>
        </Card>
      </div>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Dòng tiền Thu - Chi theo tháng</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="mt-4 h-[240px] w-full" />
            ) : (
              <MonthlyDualBarChart
                data={chartSeries}
                primaryKey="inflowVnd"
                secondaryKey="outflowVnd"
                config={cashFlowBarConfig}
                showToolbar={false}
                heightClassName="h-[255px]"
              />
            )}
          </CardContent>
        </Card>
      </>
      )}

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Sổ Quỹ Thu - Chi Vận Hành</CardTitle>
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
                placeholder="Tìm nội dung, chứng từ..."
                aria-label="Tìm kiếm bút toán sổ quỹ"
                className="h-8 pl-8 text-xs"
              />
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
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {loading ? (
            <div className="space-y-3 py-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : loadError && cashLedger.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-destructive">
                Không thể hiển thị sổ quỹ thu chi do lỗi kết nối API.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void loadLiveLedger()}
              >
                Thử lại
              </Button>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {cashLedger.length === 0
                ? 'Chưa có bút toán thu chi nào trên sổ quỹ.'
                : 'Không tìm thấy bút toán phù hợp với bộ lọc hiện tại.'}
            </div>
          ) : (
            <>
              <Table aria-label="Bảng sổ quỹ thu chi">
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-3">Phòng</TableHead>
                    <TableHead>Ngày ghi nhận</TableHead>
                    <TableHead>Loại giao dịch</TableHead>
                    <TableHead>Danh mục chi tiết</TableHead>
                    <TableHead className="text-right">Số tiền phát sinh</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedEntries.map((entry) => {
                    const apiMeta = apiEntryById.get(entry.id);
                    return (
                      <TableRow key={entry.id}>
                        <TableCell className="px-3 font-medium">{apiMeta?.roomCode ?? '—'}</TableCell>
                        <TableCell className="px-3 py-3.5 text-muted-foreground tabular-nums">
                          {entry.occurredAt}
                        </TableCell>
                        <TableCell className="py-3.5">
                          <StatusIndicator
                            label={entry.direction === 'in' ? 'Thu tiền' : 'Chi tiền'}
                            tone={entry.direction === 'in' ? 'occupied' : 'overdue'}
                          />
                        </TableCell>
                        <TableCell className="py-3.5 text-foreground">
                          {apiMeta ? shortLedgerCategory(apiMeta) : '—'}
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
                showSummary={false}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <CashEntryDialog
        open={entryDialogOpen}
        onOpenChange={setEntryDialogOpen}
        onSaved={(message) => {
          toast.add({
            type: 'success',
            title: 'Đã ghi nhận sổ quỹ',
            description: message,
          });
          void loadLiveLedger();
        }}
      />

    </div>
  );
}
