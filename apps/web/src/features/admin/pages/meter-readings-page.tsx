import * as React from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Camera,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NativeSelect } from '@/components/ui/native-select';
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
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { UtilityConsumptionChart } from '@/features/admin/components/utility-consumption-chart';
import type { UtilitySeriesPoint } from '@/features/admin/data/sample-portal-data';
import { formatNumber } from '@/features/admin/lib/format';
import {
  createBillingPeriodApi,
  fetchMeterReadingByIdApi,
  fetchMeterReadingOptions,
  fetchMeterReadings,
  type ApiMeterReadingItem,
  type ApiMeterReadingOptions,
} from '@/features/admin/lib/utilities-api';
import { cn } from '@/lib/utils';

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

const meterMonthFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
});

function readingMonthKey(reading: ApiMeterReadingItem) {
  if (reading.periodCode && /^\d{4}-(0[1-9]|1[0-2])$/.test(reading.periodCode)) return reading.periodCode;
  return meterMonthFormat.format(new Date(reading.readAt));
}

export function MeterReadingsPage() {
  const { role } = useOutletContext<AdminOutletContext>();

  const [filter, setFilter] = React.useState<ReadingLockFilter>('all');
  const [utilityFilter, setUtilityFilter] = React.useState<UtilityTypeFilter>('all');
  const currentYear = meterMonthFormat.format(new Date()).slice(0, 4);
  const [year, setYear] = React.useState(currentYear);
  const [month, setMonth] = React.useState('all');

  const [apiReadings, setApiReadings] = React.useState<ApiMeterReadingItem[]>([]);
  const [apiOptions, setApiOptions] = React.useState<ApiMeterReadingOptions | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [creatingPeriod, setCreatingPeriod] = React.useState(false);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingApiReading, setEditingApiReading] =
    React.useState<ApiMeterReadingItem | null>(null);
  const [previewEvidence, setPreviewEvidence] =
    React.useState<PreviewEvidenceItem | null>(null);

  const loadLiveData = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [list, opts] = await Promise.all([
        fetchMeterReadings(),
        fetchMeterReadingOptions(),
      ]);
      setApiReadings(list);
      setApiOptions(opts);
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

  const handleOpenEvidencePreview = React.useCallback(
    async (item: ApiMeterReadingItem) => {
      const formattedTime = formatApiTimestamp(item.readAt);
      if (item.evidencePreviewUrl) {
        setPreviewEvidence({
          code: item.evidenceCode,
          title: `Ảnh đồng hồ ${item.utility === 'electricity' ? 'điện' : 'nước'} ${item.roomCode}`,
          subtitle: `${item.periodLabel} · ${formattedTime}`,
          previewUrl: item.evidencePreviewUrl,
        });
        return;
      }

      try {
        const detail = await fetchMeterReadingByIdApi(item.id);
        setPreviewEvidence({
          code: detail.evidenceCode,
          title: `Ảnh đồng hồ ${detail.utility === 'electricity' ? 'điện' : 'nước'} ${detail.roomCode}`,
          subtitle: `${detail.periodLabel} · ${formatApiTimestamp(detail.readAt)}`,
          previewUrl: detail.evidencePreviewUrl ?? undefined,
        });
      } catch (err) {
        toast.add({
          type: 'error',
          title: 'Không tải được ảnh đồng hồ',
          description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
        });
      }
    },
    [],
  );

  const readingsByPeriod = React.useMemo(
    () => apiReadings.map(reading => ({ reading, monthKey: readingMonthKey(reading) })),
    [apiReadings],
  );
  const years = [...new Set([currentYear, ...readingsByPeriod.map(item => item.monthKey.slice(0, 4))])]
    .sort((left, right) => right.localeCompare(left));
  const selectedReadings = readingsByPeriod.filter(({ monthKey }) =>
    monthKey.startsWith(year + '-') && (month === 'all' || monthKey.endsWith('-' + month)),
  );
  const monthReadings = selectedReadings.map(({ reading }) => reading);
  const lockedCount = monthReadings.filter(reading => reading.lockedForBilling).length;
  const utilityTotals = { electricity: 0, water: 0 };
  const chartSeries: UtilitySeriesPoint[] = [];

  if (role === 'admin') {
    const monthlyTotals = new Map<string, { electricity: number; water: number }>();
    for (const { reading, monthKey } of selectedReadings) {
      const totals = monthlyTotals.get(monthKey) ?? { electricity: 0, water: 0 };
      totals[reading.utility] += reading.consumption;
      utilityTotals[reading.utility] += reading.consumption;
      monthlyTotals.set(monthKey, totals);
    }
    const peak = Math.max(0, ...Array.from(monthlyTotals.values(), totals => totals.electricity));
    for (const monthKey of [...monthlyTotals.keys()].sort()) {
      const totals = monthlyTotals.get(monthKey)!;
      chartSeries.push({
        month: 'T' + Number(monthKey.slice(5)) + '/' + monthKey.slice(0, 4),
        electricityKwh: Math.round(totals.electricity * 1000) / 1000,
        waterCubicMeters: Math.round(totals.water * 1000) / 1000,
        isPeak: month === 'all' && peak > 0 && totals.electricity === peak,
      });
    }
  }

  const normalizedRows = React.useMemo(() => {
    return monthReadings
      .map((item) => ({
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
        lockedForBilling: item.lockedForBilling,
        auditNote: item.auditNote ?? undefined,
        rawApi: item,
      }))
      .filter((item) => {
        if (filter === 'unlocked' && item.lockedForBilling) return false;
        if (filter === 'locked' && !item.lockedForBilling) return false;
        return utilityFilter === 'all' || item.utility === utilityFilter;
      });
  }, [monthReadings, filter, utilityFilter]);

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

  const hasNoPeriodsLive = !loading && !loadError && (apiOptions?.billingPeriods.length ?? 0) === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-64">
          <NativeSelect aria-label="Lọc theo tháng" value={month} onChange={event => {
            setMonth(event.target.value);
            setPage(1);
          }}>
            <option value="all">Tất cả tháng</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map(value => (
              <option key={value} value={String(value).padStart(2, '0')}>Tháng {value}</option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Lọc theo năm" value={year} onChange={event => {
            setYear(event.target.value);
            setPage(1);
          }}>
            {years.map(value => <option key={value} value={value}>Năm {value}</option>)}
          </NativeSelect>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          {(!loadError || apiOptions !== null) &&
            (role === 'admin' ? (
              <div className="flex gap-6 text-left sm:text-right">
                <div>
                  <div className="text-xs text-muted-foreground">
                    Điện
                  </div>
                  <div className="text-lg font-semibold text-foreground tabular-nums">
                    {formatNumber(utilityTotals.electricity)} kWh
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    Nước
                  </div>
                  <div className="text-lg font-semibold text-foreground tabular-nums">
                    {formatNumber(utilityTotals.water)} m³
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex gap-6 text-left sm:text-right">
                <div>
                  <div className="text-xs text-muted-foreground">Chờ lập hóa đơn</div>
                  <div className="text-lg font-semibold text-foreground tabular-nums">
                    {monthReadings.length - lockedCount} bản ghi
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Đã chốt</div>
                  <div className="text-lg font-semibold text-foreground tabular-nums">
                    {lockedCount} bản ghi
                  </div>
                </div>
              </div>
            ))}

          <div className="flex items-center gap-2">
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

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được chỉ số điện nước</AlertTitle>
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

      {role === 'admin' && (!loadError || apiOptions !== null) && (
        <Card className="shadow-none">
          <CardContent>
            {loading ? (
              <Skeleton className="mt-4 h-56 w-full rounded-lg" />
            ) : chartSeries.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Chưa có dữ liệu tiêu thụ trong kỳ đã chọn.
              </div>
            ) : (
              <UtilityConsumptionChart data={chartSeries} showMonthNavigation={false} />
            )}
          </CardContent>
        </Card>
      )}

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap justify-end gap-2 border-b border-border pb-4">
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
        </CardHeader>

        <CardContent className="pt-0">
          {loading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : loadError && apiReadings.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-destructive">
                Không thể hiển thị danh sách chỉ số do lỗi kết nối API.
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
                          onClick={() => void handleOpenEvidencePreview(item.rawApi)}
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
                                onAction={() => void handleOpenEvidencePreview(item.rawApi)}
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
                                  setEditingApiReading(item.rawApi);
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
                showSummary={false}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <ManualReadingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        options={apiOptions}
        editingApiReading={editingApiReading}
        onSaved={(msg) => {
          toast.add({
            type: 'success',
            title: 'Đã lưu chỉ số',
            description: msg,
          });
          void loadLiveData();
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
