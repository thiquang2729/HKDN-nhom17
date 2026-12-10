import * as React from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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
import { TablePagination } from '@/features/admin/components/table-pagination';
import { formatNumber } from '@/features/admin/lib/format';
import {
  downloadAuditLogsCsvApi,
  fetchAuditLogDetailApi,
  fetchAuditLogsApi,
  type ApiAuditLogItem,
  type ApiAuditLogsFilters,
  type ApiAuditLogsResponse,
  type ApiAuditModuleKey,
  type ApiAuditTargetDetail,
} from '@/features/admin/lib/reports-api';

const ALL_OPTION = '__all__';
const PAGE_SIZE = 20;

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  landlord: 'Admin',
  manager: 'Quản lý',
  resident: 'Cư dân',
  system: 'Hệ thống',
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function formatShortId(id: string | null): string {
  if (!id) return '—';
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

export function AuditLogsPanel() {
  const [fromDate, setFromDate] = React.useState<string | null>(null);
  const [toDate, setToDate] = React.useState<string | null>(null);
  const [moduleFilter, setModuleFilter] = React.useState<string>(ALL_OPTION);
  const [actorFilter, setActorFilter] = React.useState<string>(ALL_OPTION);
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [data, setData] = React.useState<ApiAuditLogsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = React.useState<ApiAuditLogItem | null>(null);
  const [targetDetail, setTargetDetail] = React.useState<ApiAuditTargetDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  React.useEffect(() => {
    if (!selectedEvent) {
      setTargetDetail(null);
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setTargetDetail(null);
    setDetailLoading(true);
    void fetchAuditLogDetailApi(selectedEvent.id)
      .then((res) => {
        if (!cancelled) setTargetDetail(res.targetDetail);
      })
      .catch(() => {
        if (!cancelled) setTargetDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedEvent]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const activeFilters = React.useMemo<ApiAuditLogsFilters>(
    () => ({
      from: fromDate ?? undefined,
      to: toDate ?? undefined,
      module:
        moduleFilter !== ALL_OPTION ? (moduleFilter as ApiAuditModuleKey) : undefined,
      actorId: actorFilter !== ALL_OPTION ? actorFilter : undefined,
      q: debouncedQuery || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [fromDate, toDate, moduleFilter, actorFilter, debouncedQuery, page],
  );

  const hasActiveFilter = Boolean(
    fromDate ||
      toDate ||
      moduleFilter !== ALL_OPTION ||
      actorFilter !== ALL_OPTION ||
      debouncedQuery,
  );

  const hasLoadedRef = React.useRef(false);

  const loadLogs = React.useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const result = await fetchAuditLogsApi(activeFilters);
        setData(result);
        hasLoadedRef.current = true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể tải nhật ký kiểm toán.';
        setError(message);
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
    void loadLogs(hasLoadedRef.current ? 'refresh' : 'initial');
  }, [loadLogs]);

  const handleResetFilters = () => {
    setFromDate(null);
    setToDate(null);
    setModuleFilter(ALL_OPTION);
    setActorFilter(ALL_OPTION);
    setSearchInput('');
    setDebouncedQuery('');
    setPage(1);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const { filename } = await downloadAuditLogsCsvApi({
        from: activeFilters.from,
        to: activeFilters.to,
        module: activeFilters.module,
        actorId: activeFilters.actorId,
        q: activeFilters.q,
      });
      toast.add({
        title: 'Đã xuất nhật ký Audit (CSV)',
        description: `Tệp ${filename} đã được tải xuống.`,
        type: 'success',
      });
    } catch (err) {
      toast.add({
        title: 'Xuất CSV thất bại',
        description:
          err instanceof Error ? err.message : 'Không thể xuất file nhật ký Audit.',
        type: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination ?? {
    page: 1,
    pageSize: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  };
  const startIndex = (pagination.page - 1) * pagination.pageSize;
  const endIndex = Math.min(startIndex + items.length, pagination.totalItems);

  return (
    <div className="space-y-5">
      {/* Thanh chỉ số tóm tắt */}
      <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-muted-foreground">Tổng sự kiện</p>
          {loading && !data ? (
            <Skeleton className="mt-2 h-7 w-20" />
          ) : (
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {formatNumber(data?.summary.totalEvents ?? 0)}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">
            {hasActiveFilter ? 'Theo bộ lọc' : 'Toàn hệ thống'}
          </p>
        </div>

        <div className="p-4">
          <p className="text-xs text-muted-foreground">Thao tác nhạy cảm</p>
          {loading && !data ? (
            <Skeleton className="mt-2 h-7 w-20" />
          ) : (
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {formatNumber(data?.summary.sensitiveEvents ?? 0)}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">Tài chính &amp; phân quyền</p>
        </div>

        <div className="p-4">
          <p className="text-xs text-muted-foreground">Tài khoản thao tác</p>
          {loading && !data ? (
            <Skeleton className="mt-2 h-7 w-16" />
          ) : (
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {formatNumber(data?.summary.uniqueActors ?? 0)}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">Người dùng duy nhất</p>
        </div>

        <div className="p-4">
          <p className="text-xs text-muted-foreground">Sự kiện gần nhất</p>
          {loading && !data ? (
            <Skeleton className="mt-2 h-7 w-32" />
          ) : (
            <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {data?.summary.latestEventAt
                ? formatDateTime(data.summary.latestEventAt)
                : '—'}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">Ghi nhận tự động</p>
        </div>
      </div>

      {/* Bộ lọc & hành động gọn trong 1 hàng */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Tìm kiếm nhật ký kiểm toán"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Tìm hành động, email, mã..."
            className="h-9 pl-9"
          />
        </div>

        <div className="w-[150px]">
          <DatePicker
            id="audit-from"
            value={fromDate}
            onChange={(val) => {
              setFromDate(val);
              setPage(1);
            }}
            placeholder="Từ ngày"
            clearable
          />
        </div>

        <div className="w-[150px]">
          <DatePicker
            id="audit-to"
            value={toDate}
            onChange={(val) => {
              setToDate(val);
              setPage(1);
            }}
            placeholder="Đến ngày"
            clearable
          />
        </div>

        <div className="w-[165px]">
          <Select
            value={moduleFilter}
            onValueChange={(val) => {
              setModuleFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger id="audit-module" aria-label="Nhóm nghiệp vụ" className="h-9">
              <SelectValue placeholder="Tất cả nhóm" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_OPTION}>Tất cả nhóm</SelectItem>
              {(data?.filterOptions.modules ?? []).map((m) => (
                <SelectItem key={m.key} value={m.key}>
                  {m.label} ({m.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-[160px]">
          <Select
            value={actorFilter}
            onValueChange={(val) => {
              setActorFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger id="audit-actor" aria-label="Người thực hiện" className="h-9">
              <SelectValue placeholder="Tất cả tài khoản" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_OPTION}>Tất cả tài khoản</SelectItem>
              {(data?.filterOptions.actors ?? []).map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasActiveFilter && (
          <Button variant="ghost" size="sm" className="h-9" onClick={handleResetFilters}>
            <RotateCcw aria-hidden="true" className="size-4" />
            Đặt lại
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          className="h-9"
          isDisabled={loading || refreshing}
          onClick={() => void loadLogs('refresh')}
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
          className="h-9"
          isDisabled={loading || exporting || pagination.totalItems === 0}
          onClick={() => void handleExportCsv()}
        >
          {exporting ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <FileSpreadsheet aria-hidden="true" className="size-4" />
          )}
          Xuất CSV
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được nhật ký kiểm toán</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Bảng nhật ký */}
      <div className="rounded-xl border border-border bg-card p-4">
        {loading && !data ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <ShieldCheck aria-hidden="true" className="mb-2 size-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              Chưa có sự kiện kiểm toán phù hợp
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Thử mở rộng khoảng thời gian hoặc đặt lại bộ lọc.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[165px]">Thời gian</TableHead>
                    <TableHead>Người thực hiện</TableHead>
                    <TableHead className="w-[170px]">Nhóm</TableHead>
                    <TableHead>Hành động</TableHead>
                    <TableHead className="w-[120px] text-right">Mã đối tượng</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow
                      key={item.id}
                      onClick={() => setSelectedEvent(item)}
                      className="cursor-pointer"
                    >
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {item.actorName}
                          </span>
                          {item.actorRole && (
                            <Badge variant="secondary" className="text-[11px]">
                              {ROLE_LABELS[item.actorRole] ?? item.actorRole}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.moduleLabel}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">
                            {item.actionLabel}
                          </span>
                          {item.isSensitive && (
                            <Badge variant="destructive" className="text-[11px]">
                              Nhạy cảm
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatShortId(item.targetId)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              startIndex={startIndex}
              endIndex={endIndex}
              itemLabel="sự kiện"
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Sheet chi tiết sự kiện */}
      <Sheet
        open={selectedEvent !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null);
        }}
      >
        <SheetContent className="sm:max-w-md">
          {selectedEvent && (
            <>
              <SheetHeader className="border-b border-border">
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  <Badge variant="outline">{selectedEvent.moduleLabel}</Badge>
                  {selectedEvent.isSensitive && (
                    <Badge variant="destructive">Nhạy cảm</Badge>
                  )}
                </div>
                <SheetTitle>{selectedEvent.actionLabel}</SheetTitle>
                <SheetDescription className="tabular-nums">
                  {formatDateTime(selectedEvent.createdAt)}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
                {/* Chi tiết đối tượng tra ngược từ DB */}
                <div className="rounded-lg border border-border bg-card p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {targetDetail ? targetDetail.entityType : 'Chi tiết đối tượng'}
                    </h4>
                    {targetDetail && (
                      <span className="truncate text-xs font-medium text-foreground">
                        {targetDetail.title}
                      </span>
                    )}
                  </div>
                  {detailLoading ? (
                    <div className="space-y-2.5 pt-1">
                      <Skeleton className="h-5 w-full" />
                      <Skeleton className="h-5 w-4/5" />
                      <Skeleton className="h-5 w-3/4" />
                    </div>
                  ) : targetDetail && targetDetail.fields.length > 0 ? (
                    <dl className="divide-y divide-border">
                      {targetDetail.fields.map((field) => (
                        <div
                          key={field.label}
                          className="flex items-start justify-between gap-4 py-2.5"
                        >
                          <dt className="shrink-0 text-muted-foreground">{field.label}</dt>
                          <dd className="text-right font-medium text-foreground">
                            {field.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Không còn dữ liệu chi tiết cho đối tượng này (có thể đã bị xóa).
                    </p>
                  )}
                </div>

                {/* Thông tin người thực hiện & mã kỹ thuật */}
                <dl className="divide-y divide-border rounded-lg border border-border bg-card px-4">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">Người thực hiện</dt>
                    <dd className="text-right font-medium text-foreground">
                      {selectedEvent.actorName}
                    </dd>
                  </div>
                  {selectedEvent.actorEmail && (
                    <div className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-muted-foreground">Email</dt>
                      <dd className="text-right text-foreground">
                        {selectedEvent.actorEmail}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">Vai trò</dt>
                    <dd className="text-right font-medium text-foreground">
                      {selectedEvent.actorRole
                        ? (ROLE_LABELS[selectedEvent.actorRole] ?? selectedEvent.actorRole)
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">Mã hành động</dt>
                    <dd className="font-mono text-xs text-foreground">
                      {selectedEvent.action}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="shrink-0 text-muted-foreground">Mã đối tượng</dt>
                    <dd className="break-all text-right font-mono text-xs text-foreground">
                      {selectedEvent.targetId ?? '—'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="shrink-0 text-muted-foreground">Mã sự kiện</dt>
                    <dd className="break-all text-right font-mono text-xs text-muted-foreground">
                      {selectedEvent.id}
                    </dd>
                  </div>
                </dl>

                {selectedEvent.targetPath && (
                  <Link
                    to={selectedEvent.targetPath}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
                  >
                    Mở phân hệ {selectedEvent.moduleLabel}
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </Link>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
