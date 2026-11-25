import * as React from 'react';
import { FileText, Plus, RefreshCw, Search, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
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
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { ActiveDonutChart, type DonutSliceItem } from '@/features/admin/components/active-donut-chart';
import { CashEntryDialog } from '@/features/admin/components/cash-entry-dialog';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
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
  type CashLedgerSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  adjustCashLedgerEntryApi,
  fetchCashLedgerApi,
  mapApiCashEntryToUi,
  mapApiMonthlySeriesToUi,
  type ApiCashLedgerEntry,
  type ApiCashLedgerSourceKind,
  type ApiCashLedgerSummary,
  type ApiMonthlyCashFlowPoint,
} from '@/features/admin/lib/cash-ledger-api';
import { formatSignedVnd, formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';
import { useOptionalPortalSession } from '@/ported/admin/components/auth/PortalSessionGate';

type LedgerFilter = 'all' | 'in' | 'out';

const FILTER_OPTIONS: readonly { value: LedgerFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in', label: 'Thu tiền' },
  { value: 'out', label: 'Chi trả' },
];

const SOURCE_BADGE_LABELS: Record<ApiCashLedgerSourceKind, string> = {
  payment: 'Hóa đơn',
  ticket: 'Sửa chữa',
  adjustment: 'Bù trừ',
  manual: 'Thủ công',
};

const cashSummaryChartConfig = {
  inflow: { label: 'Tổng thu ghi nhận', color: 'var(--status-occupied)' },
  outflow: { label: 'Tổng chi ghi nhận', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

const cashFlowBarConfig = {
  inflowVnd: { label: 'Thu tiền', color: 'var(--status-occupied)' },
  outflowVnd: { label: 'Chi trả', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

export function CashLedgerPage() {
  const sessionUser = useOptionalPortalSession();
  const liveMode = Boolean(sessionUser);
  const { cashLedger: sampleCashLedger } = useAdminSampleStore();

  const [apiEntries, setApiEntries] = React.useState<ApiCashLedgerEntry[]>([]);
  const [apiSummary, setApiSummary] = React.useState<ApiCashLedgerSummary | null>(null);
  const [apiMonthlySeries, setApiMonthlySeries] = React.useState<ApiMonthlyCashFlowPoint[]>([]);
  const [loading, setLoading] = React.useState(liveMode);

  const [filter, setFilter] = React.useState<LedgerFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [entryDialogOpen, setEntryDialogOpen] = React.useState(false);
  const [previewEvidence, setPreviewEvidence] =
    React.useState<PreviewEvidenceItem | null>(null);

  const [adjustTarget, setAdjustTarget] = React.useState<CashLedgerSampleItem | null>(null);
  const [adjustAmountText, setAdjustAmountText] = React.useState('');
  const [adjustReason, setAdjustReason] = React.useState('');
  const [adjustError, setAdjustError] = React.useState<string | null>(null);
  const [adjusting, setAdjusting] = React.useState(false);
  const adjustIdempotencyRef = React.useRef<string>('');

  const loadLiveLedger = React.useCallback(async () => {
    if (!liveMode) return;
    setLoading(true);
    try {
      const res = await fetchCashLedgerApi();
      setApiEntries(res.entries);
      setApiSummary(res.summary);
      setApiMonthlySeries(res.monthlySeries);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không tải được sổ quỹ thu chi',
        description:
          err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối máy chủ API.',
      });
    } finally {
      setLoading(false);
    }
  }, [liveMode]);

  React.useEffect(() => {
    void loadLiveLedger();
  }, [loadLiveLedger]);

  const cashLedger = React.useMemo(
    () => (liveMode ? apiEntries.map(mapApiCashEntryToUi) : sampleCashLedger),
    [liveMode, apiEntries, sampleCashLedger],
  );

  const apiEntryById = React.useMemo(
    () => new Map(apiEntries.map((item) => [item.id, item])),
    [apiEntries],
  );

  const totalInVnd = React.useMemo(
    () =>
      liveMode
        ? apiSummary?.totalInVnd ?? 0
        : cashLedger
            .filter((e) => e.direction === 'in')
            .reduce((sum, e) => sum + e.amountVnd, 0),
    [liveMode, apiSummary, cashLedger],
  );
  const totalOutVnd = React.useMemo(
    () =>
      liveMode
        ? apiSummary?.totalOutVnd ?? 0
        : cashLedger
            .filter((e) => e.direction === 'out')
            .reduce((sum, e) => sum + e.amountVnd, 0),
    [liveMode, apiSummary, cashLedger],
  );
  const inCount = React.useMemo(
    () =>
      liveMode
        ? apiSummary?.inCount ?? 0
        : cashLedger.filter((e) => e.direction === 'in').length,
    [liveMode, apiSummary, cashLedger],
  );
  const outCount = liveMode ? apiSummary?.outCount ?? 0 : cashLedger.length - inCount;
  const netCashFlowVnd = totalInVnd - totalOutVnd;

  const chartSeries = React.useMemo(
    () =>
      liveMode
        ? mapApiMonthlySeriesToUi(apiMonthlySeries)
        : CASH_FLOW_MONTHLY_SERIES,
    [liveMode, apiMonthlySeries],
  );

  const {
    visibleData: visibleCashSeries,
    canPrev: canPrevCash,
    canNext: canNextCash,
    goPrev: goPrevCash,
    goNext: goNextCash,
  } = useMonthWindow(chartSeries, 6);
  const cashRangeLabel = formatMonthRangeLabel(visibleCashSeries);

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

  const openAdjustDialog = (entry: CashLedgerSampleItem) => {
    setAdjustTarget(entry);
    setAdjustAmountText(String(entry.amountVnd));
    setAdjustReason('');
    setAdjustError(null);
    adjustIdempotencyRef.current = `adj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  };

  const handleSubmitAdjust = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adjustTarget) return;

    const trimmedReason = adjustReason.trim();
    if (trimmedReason.length < 3) {
      setAdjustError('Vui lòng nhập lý do bù trừ (tối thiểu 3 ký tự).');
      return;
    }

    const parsedAmount = Number(adjustAmountText.replace(/[.,\s]/g, ''));
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) {
      setAdjustError('Số tiền bù trừ phải là số nguyên dương hợp lệ.');
      return;
    }
    if (parsedAmount > adjustTarget.amountVnd) {
      setAdjustError(
        `Số tiền bù trừ không được vượt quá bút toán gốc (${formatVnd(adjustTarget.amountVnd)}).`,
      );
      return;
    }

    setAdjusting(true);
    setAdjustError(null);
    try {
      await adjustCashLedgerEntryApi(
        adjustTarget.id,
        {
          amountVnd: parsedAmount,
          reason: trimmedReason,
        },
        adjustIdempotencyRef.current,
      );
      toast.add({
        type: 'success',
        title: 'Đã lập bút toán bù trừ',
        description: `Đã ghi nhận bút toán ${adjustTarget.direction === 'in' ? 'chi' : 'thu'} bù trừ ${formatVnd(parsedAmount)} cho ${adjustTarget.evidenceCode}.`,
      });
      setAdjustTarget(null);
      void loadLiveLedger();
    } catch (err) {
      setAdjustError(err instanceof Error ? err.message : 'Không thể lập bút toán bù trừ.');
    } finally {
      setAdjusting(false);
    }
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
            Sổ quỹ thu chi
            {!liveMode && ` · ${FACILITY_SUMMARY.name}`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ghi nhận thu/chi thủ công kèm chứng từ đối soát (append-only, chỉ dành cho Admin).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {liveMode && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isDisabled={loading}
              onClick={() => void loadLiveLedger()}
            >
              <RefreshCw
                data-icon="inline-start"
                aria-hidden="true"
                className={cn(loading && 'animate-spin')}
              />
              Tải lại
            </Button>
          )}
          <Button type="button" size="sm" onClick={() => setEntryDialogOpen(true)}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Ghi nhận thu / chi
          </Button>
        </div>
      </div>

      {!liveMode && <SampleDataNotice context="B09 / FR.09.4.1 · Sổ quỹ thu chi" />}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng thu ghi nhận</CardDescription>
            {loading ? (
              <Skeleton className="mt-1 h-7 w-36" />
            ) : (
              <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
                {formatSignedVnd(totalInVnd, 'in')}
              </CardTitle>
            )}
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {inCount} bút toán thu hóa đơn, tiền cọc và thu ngoài kỳ.
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng chi ghi nhận</CardDescription>
            {loading ? (
              <Skeleton className="mt-1 h-7 w-36" />
            ) : (
              <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
                {formatSignedVnd(totalOutVnd, 'out')}
              </CardTitle>
            )}
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {outCount} bút toán chi điện nước tòa nhà và sửa chữa.
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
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
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            Tổng hợp từ {cashLedger.length} giao dịch trên sổ quỹ.
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="flex flex-col shadow-none xl:col-span-5">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex min-h-7 items-center justify-between gap-2">
              <CardTitle className="text-base">Cơ cấu thu chi</CardTitle>
            </div>
            <CardDescription className="tabular-nums">
              Tỷ trọng thu chi trên {cashLedger.length} bút toán.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-center pt-0">
            {loading ? (
              <div className="flex h-[240px] items-center justify-center">
                <Skeleton className="size-40 rounded-full" />
              </div>
            ) : (
              <ActiveDonutChart
                items={summarySlices}
                config={cashSummaryChartConfig}
                centerLabel="Thu / Chi"
                formatValue={(val) => formatVnd(val)}
                formatCenterValue={(item, total) =>
                  total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
                }
              />
            )}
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
            {loading ? (
              <Skeleton className="mt-4 h-[240px] w-full" />
            ) : (
              <MonthlyDualBarChart
                data={visibleCashSeries}
                primaryKey="inflowVnd"
                secondaryKey="outflowVnd"
                config={cashFlowBarConfig}
                showToolbar={false}
                heightClassName="h-[255px]"
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Sổ Quỹ Thu - Chi Vận Hành</CardTitle>
            <CardDescription>
              Dữ liệu append-only; điều chỉnh sai sót bằng bút toán bù trừ.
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
                    <TableHead className="px-3">Ngày ghi nhận</TableHead>
                    <TableHead>Loại giao dịch</TableHead>
                    <TableHead>Danh mục chi tiết</TableHead>
                    <TableHead className="text-right">Số tiền phát sinh</TableHead>
                    <TableHead>Người thực hiện</TableHead>
                    <TableHead>Chứng từ</TableHead>
                    {liveMode && <TableHead className="px-3 text-right">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedEntries.map((entry) => {
                    const apiMeta = liveMode ? apiEntryById.get(entry.id) : undefined;
                    return (
                      <TableRow key={entry.id}>
                        <TableCell className="px-3 py-3.5 text-muted-foreground tabular-nums">
                          {entry.occurredAt}
                        </TableCell>
                        <TableCell className="py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusIndicator
                              label={entry.direction === 'in' ? 'Thu tiền' : 'Chi trả'}
                              tone={entry.direction === 'in' ? 'occupied' : 'overdue'}
                            />
                            {apiMeta && (
                              <Badge variant="outline" className="text-[11px]">
                                {SOURCE_BADGE_LABELS[apiMeta.sourceKind]}
                              </Badge>
                            )}
                          </div>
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
                        <TableCell className="py-3.5">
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
                        {liveMode && (
                          <TableCell className="px-3 py-3.5 text-right">
                            {apiMeta?.canAdjust !== false && apiMeta?.sourceKind === 'manual' ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => openAdjustDialog(entry)}
                              >
                                <Undo2 data-icon="inline-start" aria-hidden="true" />
                                Bù trừ
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        )}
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
                itemLabel="giao dịch"
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <CashEntryDialog
        open={entryDialogOpen}
        onOpenChange={setEntryDialogOpen}
        liveMode={liveMode}
        onSaved={(message) =>
          toast.add({
            type: 'success',
            title: 'Đã ghi sổ quỹ (mẫu)',
            description: message,
          })
        }
        onSavedLive={(message) => {
          toast.add({
            type: 'success',
            title: 'Đã ghi nhận sổ quỹ',
            description: message,
          });
          void loadLiveLedger();
        }}
      />

      <Dialog
        open={adjustTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAdjustTarget(null);
        }}
        className="max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>Lập bút toán bù trừ</DialogTitle>
          <DialogDescription>
            Tạo bút toán ngược chiều (append-only), giữ nguyên bút toán gốc để đối soát.
          </DialogDescription>
        </DialogHeader>

        {adjustTarget && (
          <form onSubmit={handleSubmitAdjust} className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
              Bút toán gốc:{' '}
              <strong className="font-mono text-foreground">
                {adjustTarget.evidenceCode}
              </strong>{' '}
              · {adjustTarget.direction === 'in' ? 'Thu' : 'Chi'}{' '}
              <strong className="text-foreground tabular-nums">
                {formatVnd(adjustTarget.amountVnd)}
              </strong>{' '}
              → Bút toán mới sẽ ghi{' '}
              <strong className="text-foreground">
                {adjustTarget.direction === 'in' ? 'Chi trả' : 'Thu tiền'}
              </strong>
              .
            </div>

            <Field>
              <FieldLabel htmlFor="adjust-amount">Số tiền bù trừ (VNĐ) *</FieldLabel>
              <Input
                id="adjust-amount"
                type="number"
                min="1"
                max={adjustTarget.amountVnd}
                step="1"
                value={adjustAmountText}
                onChange={(e) => {
                  setAdjustAmountText(e.target.value);
                  setAdjustError(null);
                }}
                className="tabular-nums"
              />
              <FieldDescription className="tabular-nums">
                Tối đa {formatVnd(adjustTarget.amountVnd)} (mặc định bù trừ toàn phần).
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="adjust-reason">Lý do bù trừ *</FieldLabel>
              <Textarea
                id="adjust-reason"
                rows={3}
                value={adjustReason}
                onChange={(e) => {
                  setAdjustReason(e.target.value);
                  setAdjustError(null);
                }}
                placeholder="Ví dụ: Nhập nhầm số tiền hoặc hủy phiếu chi trùng..."
                required
              />
              {adjustError && <FieldError>{adjustError}</FieldError>}
            </Field>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                isDisabled={adjusting}
                onClick={() => setAdjustTarget(null)}
              >
                Hủy
              </Button>
              <Button type="submit" isDisabled={adjusting}>
                {adjusting ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Undo2 data-icon="inline-start" aria-hidden="true" />
                )}
                Xác nhận bù trừ
              </Button>
            </DialogFooter>
          </form>
        )}
      </Dialog>

      <EvidencePreviewDialog
        item={previewEvidence}
        onOpenChange={(open) => {
          if (!open) setPreviewEvidence(null);
        }}
      />
    </div>
  );
}
