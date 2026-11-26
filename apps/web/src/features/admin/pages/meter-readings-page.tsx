import * as React from 'react';
import {
  CalendarPlus,
  Camera,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import { ManualReadingDialog } from '@/features/admin/components/manual-reading-dialog';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { UtilityConsumptionChart } from '@/features/admin/components/utility-consumption-chart';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import {
  FACILITY_SUMMARY,
  type ManualReadingSampleItem,
  type UtilitySeriesPoint,
} from '@/features/admin/data/sample-portal-data';
import { formatNumber } from '@/features/admin/lib/format';
import {
  createBillingPeriodApi,
  fetchMeterReadingOptions,
  fetchMeterReadings,
  fetchMeterReadingSummary,
  type ApiMeterReadingItem,
  type ApiMeterReadingOptions,
  type ApiMeterReadingSummary,
} from '@/features/admin/lib/utilities-api';
import { cn } from '@/lib/utils';
import { useOptionalPortalSession } from '@/ported/admin/components/auth/PortalSessionGate';

type ReadingLockFilter = 'all' | 'unlocked' | 'locked';
type UtilityTypeFilter = 'all' | 'electricity' | 'water';

const LOCK_FILTERS: readonly { value: ReadingLockFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'unlocked', label: 'Chờ lập hóa đơn' },
  { value: 'locked', label: 'Đã chốt' },
];

const UTILITY_FILTERS: readonly { value: UtilityTypeFilter; label: string }[] = [
  { value: 'all', label: 'Điện & nước' },
  { value: 'electricity', label: 'Điện' },
  { value: 'water', label: 'Nước' },
];

function formatApiTimestamp(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function buildCurrentMonthPeriodPayload(schedule?: {
  billingCloseDay: number;
  dueDays: number;
}) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  const toIso = (d: Date) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

  const closeDay = Math.min(28, Math.max(1, schedule?.billingCloseDay ?? 25));
  const dueDays = Math.min(60, Math.max(0, schedule?.dueDays ?? 5));

  // Chu kỳ chốt liên tục không đứt quãng: từ (closeDay + 1) tháng trước đến closeDay tháng này
  const prevCloseUtc = new Date(Date.UTC(year, month - 2, closeDay));
  const startsUtc = new Date(prevCloseUtc.getTime() + 86_400_000);
  const endsUtc = new Date(Date.UTC(year, month - 1, closeDay));
  const dueUtc = new Date(endsUtc.getTime() + dueDays * 86_400_000);

  return {
    code: `${year}-${pad(month)}`,
    label: `Tháng ${pad(month)}/${year}`,
    startsOn: toIso(startsUtc),
    endsOn: toIso(endsUtc),
    dueOn: toIso(dueUtc),
  };
}

export function MeterReadingsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const sessionUser = useOptionalPortalSession();
  const liveMode = Boolean(sessionUser);

  const { readings: sampleReadings, utilitySeries: sampleSeries } = useAdminSampleStore();

  const [filter, setFilter] = React.useState<ReadingLockFilter>('all');
  const [utilityFilter, setUtilityFilter] = React.useState<UtilityTypeFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [apiReadings, setApiReadings] = React.useState<ApiMeterReadingItem[]>([]);
  const [apiSummary, setApiSummary] = React.useState<ApiMeterReadingSummary | null>(null);
  const [apiOptions, setApiOptions] = React.useState<ApiMeterReadingOptions | null>(null);
  const [loading, setLoading] = React.useState(liveMode);
  const [creatingPeriod, setCreatingPeriod] = React.useState(false);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingReading, setEditingReading] =
    React.useState<ManualReadingSampleItem | null>(null);
  const [editingApiReading, setEditingApiReading] =
    React.useState<ApiMeterReadingItem | null>(null);
  const [previewEvidence, setPreviewEvidence] =
    React.useState<PreviewEvidenceItem | null>(null);

  const loadLiveData = React.useCallback(async () => {
    if (!liveMode) return;
    setLoading(true);
    try {
      const [list, summary, opts] = await Promise.all([
        fetchMeterReadings(),
        fetchMeterReadingSummary(),
        fetchMeterReadingOptions(),
      ]);
      setApiReadings(list);
      setApiSummary(summary);
      setApiOptions(opts);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không tải được chỉ số điện nước',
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

  const chartSeries: readonly UtilitySeriesPoint[] = React.useMemo(() => {
    if (!liveMode) return sampleSeries;
    const raw = apiSummary?.series ?? [];
    if (raw.length === 0) return [];
    const maxElec = Math.max(...raw.map((p) => p.electricityKwh), 0);
    return raw.map((point) => ({
      month: point.monthLabel,
      electricityKwh: point.electricityKwh,
      waterCubicMeters: point.waterCubicMeters,
      isPeak: maxElec > 0 && point.electricityKwh === maxElec,
    }));
  }, [liveMode, sampleSeries, apiSummary]);

  const latestUtility = chartSeries[chartSeries.length - 1];

  const normalizedRows = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = liveMode
      ? apiReadings.map((item) => ({
          id: item.id,
          roomCode: item.roomCode,
          utility: item.utility,
          periodLabel: item.periodLabel,
          readAt: formatApiTimestamp(item.readAt),
          previousValue: item.previousValue,
          currentValue: item.currentValue,
          consumption: item.consumption,
          unit: item.unit,
          evidenceCode: item.evidenceCode,
          evidencePreviewUrl: item.evidencePreviewUrl ?? undefined,
          lockedForBilling: item.lockedForBilling,
          auditNote: item.auditNote ?? undefined,
          rawApi: item,
          rawSample: null as ManualReadingSampleItem | null,
        }))
      : sampleReadings.map((item) => ({
          id: item.id,
          roomCode: item.roomCode,
          utility: item.utility,
          periodLabel: item.periodLabel,
          readAt: item.readAt,
          previousValue: item.previousValue,
          currentValue: item.currentValue,
          consumption: item.consumption,
          unit: item.unit,
          evidenceCode: item.evidenceCode,
          evidencePreviewUrl: item.evidencePreviewUrl,
          lockedForBilling: item.lockedForBilling,
          auditNote: item.auditNote,
          rawApi: null as ApiMeterReadingItem | null,
          rawSample: item,
        }));

    return list.filter((item) => {
      if (filter === 'unlocked' && item.lockedForBilling) return false;
      if (filter === 'locked' && !item.lockedForBilling) return false;
      if (utilityFilter !== 'all' && item.utility !== utilityFilter) return false;
      if (!query) return true;
      return (
        item.roomCode.toLowerCase().includes(query) ||
        item.evidenceCode.toLowerCase().includes(query) ||
        item.periodLabel.toLowerCase().includes(query) ||
        (item.auditNote?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [liveMode, apiReadings, sampleReadings, filter, utilityFilter, searchQuery]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedReadings,
    setPage,
  } = usePagination(normalizedRows, 8);

  const handleOpenCreate = () => {
    setEditingReading(null);
    setEditingApiReading(null);
    setDialogOpen(true);
  };

  const handleCreateCurrentPeriod = async () => {
    setCreatingPeriod(true);
    try {
      const created = await createBillingPeriodApi(
        buildCurrentMonthPeriodPayload(apiOptions?.schedule),
      );
      toast.add({
        type: 'success',
        title: 'Đã tạo kỳ tính phí',
        description: `${created.label} (${created.code})`,
      });
      await loadLiveData();
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không thể tạo kỳ tính phí',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setCreatingPeriod(false);
    }
  };

  const handleFilterChange = (nextFilter: ReadingLockFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const hasNoPeriodsLive = liveMode && !loading && (apiOptions?.billingPeriods.length ?? 0) === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Chỉ số điện nước thủ công
            {!liveMode && ` · ${FACILITY_SUMMARY.periodLabel}`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Nhập tay chỉ số điện/nước kèm ảnh đồng hồ bắt buộc (FR.01.3.1).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          {role === 'admin' ? (
            <div className="flex gap-6 text-left sm:text-right">
              <div>
                <div className="text-xs text-muted-foreground">
                  Điện {latestUtility?.month ?? 'gần nhất'}
                </div>
                <div className="text-lg font-semibold text-foreground tabular-nums">
                  {formatNumber(latestUtility?.electricityKwh ?? 0)} kWh
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Nước {latestUtility?.month ?? 'gần nhất'}
                </div>
                <div className="text-lg font-semibold text-foreground tabular-nums">
                  {formatNumber(latestUtility?.waterCubicMeters ?? 0)} m³
                </div>
              </div>
            </div>
          ) : (
            <div className="flex gap-6 text-left sm:text-right">
              <div>
                <div className="text-xs text-muted-foreground">Chờ lập hóa đơn</div>
                <div className="text-lg font-semibold text-foreground tabular-nums">
                  {apiSummary?.counts.unlocked ?? normalizedRows.filter((r) => !r.lockedForBilling).length} bản ghi
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Đã chốt</div>
                <div className="text-lg font-semibold text-foreground tabular-nums">
                  {apiSummary?.counts.locked ?? normalizedRows.filter((r) => r.lockedForBilling).length} bản ghi
                </div>
              </div>
            </div>
          )}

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

            {hasNoPeriodsLive && role === 'admin' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                isDisabled={creatingPeriod}
                onClick={() => void handleCreateCurrentPeriod()}
              >
                {creatingPeriod ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <CalendarPlus data-icon="inline-start" aria-hidden="true" />
                )}
                Tạo kỳ tháng này
              </Button>
            )}

            <Button type="button" size="sm" onClick={handleOpenCreate}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Nhập chỉ số thủ công
            </Button>
          </div>
        </div>
      </div>

      {!liveMode && <SampleDataNotice context="B02 · Chỉ số điện nước" />}

      {role === 'admin' && (
        <Card className="shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base">Sản lượng tiêu thụ toàn tòa theo kỳ</CardTitle>
            <CardDescription>
              Biến động điện (kWh) và nước (m³) tổng hợp từ các kỳ chốt chỉ số thủ công.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="mt-4 h-56 w-full rounded-lg" />
            ) : chartSeries.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Chưa có dữ liệu chỉ số để vẽ biểu đồ tiêu thụ theo kỳ.
              </div>
            ) : (
              <UtilityConsumptionChart data={chartSeries} />
            )}
          </CardContent>
        </Card>
      )}

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Danh sách chỉ số nhập tay</CardTitle>
            <CardDescription>
              Chỉ số chưa lên hóa đơn được phép điều chỉnh kèm audit note; đã chốt sẽ bất biến.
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
                placeholder="Tìm phòng, mã ảnh..."
                aria-label="Tìm kiếm chỉ số"
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div
              role="group"
              aria-label="Lọc loại công tơ"
              className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
            >
              {UTILITY_FILTERS.map((option) => {
                const selected = utilityFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setUtilityFilter(option.value);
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

            <div
              role="group"
              aria-label="Lọc trạng thái chốt chỉ số"
              className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
            >
              {LOCK_FILTERS.map((option) => {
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
            <div className="space-y-3 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : pagedReadings.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-foreground">Chưa có bản ghi chỉ số phù hợp</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Bấm &ldquo;Nhập chỉ số thủ công&rdquo; để ghi nhận số điện/nước kèm ảnh đồng hồ.
              </p>
            </div>
          ) : (
            <>
              <Table aria-label="Bảng chỉ số điện nước nhập tay">
                <TableHeader>
                  <TableRow>
                    <TableHead>Phòng</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Kỳ / mục đích</TableHead>
                    <TableHead className="text-right">Chỉ số cũ</TableHead>
                    <TableHead className="text-right">Chỉ số mới</TableHead>
                    <TableHead className="text-right">Tiêu thụ</TableHead>
                    <TableHead>Ảnh đồng hồ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedReadings.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-foreground tabular-nums">
                        {item.roomCode}
                      </TableCell>
                      <TableCell>{item.utility === 'electricity' ? 'Điện' : 'Nước'}</TableCell>
                      <TableCell className="text-muted-foreground">
                        <div>{item.periodLabel}</div>
                        <div className="text-xs text-muted-foreground/80 tabular-nums">
                          {item.readAt}
                        </div>
                        {item.auditNote && (
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            Sửa: {item.auditNote}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {formatNumber(item.previousValue)}
                      </TableCell>
                      <TableCell className="text-right font-medium text-foreground tabular-nums">
                        {formatNumber(item.currentValue)}
                      </TableCell>
                      <TableCell className="text-right font-medium text-foreground tabular-nums">
                        {formatNumber(item.consumption)} {item.unit}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewEvidence({
                              code: item.evidenceCode,
                              title: `Ảnh đồng hồ ${item.utility === 'electricity' ? 'điện' : 'nước'} ${item.roomCode}`,
                              subtitle: `${item.periodLabel} · ${item.readAt}`,
                              previewUrl: item.evidencePreviewUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-primary hover:underline"
                        >
                          <Camera aria-hidden="true" className="size-3.5" />
                          {item.evidenceCode}
                        </button>
                      </TableCell>
                      <TableCell>
                        <StatusIndicator
                          label={item.lockedForBilling ? 'Đã chốt hóa đơn' : 'Chờ lập hóa đơn'}
                          tone={item.lockedForBilling ? 'occupied' : 'neutral'}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenuTrigger>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Thao tác chỉ số phòng ${item.roomCode}`}
                          >
                            <MoreHorizontal />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>
                                {item.roomCode} · {item.utility === 'electricity' ? 'Điện' : 'Nước'}
                              </DropdownMenuLabel>
                              <DropdownMenuItem
                                textValue="Xem ảnh đồng hồ"
                                onAction={() =>
                                  setPreviewEvidence({
                                    code: item.evidenceCode,
                                    title: `Ảnh đồng hồ ${item.utility === 'electricity' ? 'điện' : 'nước'} ${item.roomCode}`,
                                    subtitle: `${item.periodLabel} · ${item.readAt}`,
                                    previewUrl: item.evidencePreviewUrl,
                                  })
                                }
                              >
                                <Camera />
                                Xem ảnh đồng hồ
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                textValue="Điều chỉnh chỉ số"
                                isDisabled={item.lockedForBilling}
                                onAction={() => {
                                  if (liveMode && item.rawApi) {
                                    setEditingApiReading(item.rawApi);
                                    setEditingReading(null);
                                  } else if (item.rawSample) {
                                    setEditingReading(item.rawSample);
                                    setEditingApiReading(null);
                                  }
                                  setDialogOpen(true);
                                }}
                              >
                                {item.lockedForBilling ? <Lock /> : <Pencil />}
                                {item.lockedForBilling
                                  ? 'Đã chốt hóa đơn (bất biến)'
                                  : 'Điều chỉnh chỉ số'}
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenu>
                        </DropdownMenuTrigger>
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
                itemLabel="chỉ số"
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <ManualReadingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        role={role}
        liveMode={liveMode}
        options={apiOptions}
        editingReading={editingReading}
        editingApiReading={editingApiReading}
        onSaved={(msg) => {
          toast.add({
            type: 'success',
            title: 'Đã lưu chỉ số',
            description: msg,
          });
          if (liveMode) {
            void loadLiveData();
          }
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
