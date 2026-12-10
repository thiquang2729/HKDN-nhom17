import * as React from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  FileText,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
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
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { toast } from '@/components/ui/toast';
import { Ct01DeclarationPreview } from '@/features/admin/components/ct01-declaration-preview';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import {
  createResidenceExportApi,
  downloadResidenceExportApi,
  fetchComplianceResidentsApi,
  fetchCt01DataApi,
  fetchResidenceExportsApi,
  upsertResidenceRegistrationApi,
  type ApiComplianceResidentItem,
  type ApiComplianceSummary,
  type ApiCt01Data,
  type ApiResidenceExportJob,
  type ComplianceAlertKind,
  type ExportTemplateVersion,
  type RegistrationStatus,
  type RegistrationType,
} from '@/features/admin/lib/compliance-api';

const STATUS_META: Record<RegistrationStatus, { label: string; tone: StatusTone }> = {
  registered: { label: 'Đã đăng ký tạm trú', tone: 'occupied' },
  notified: { label: 'Đã báo lưu trú', tone: 'reserved' },
  unregistered: { label: 'Chưa khai báo', tone: 'expiring' },
  deregistered: { label: 'Đã xóa tạm trú', tone: 'neutral' },
};

const EXPORT_STATUS_META: Record<
  ApiResidenceExportJob['status'],
  { label: string; tone: StatusTone }
> = {
  queued: { label: 'Đang chờ', tone: 'neutral' },
  processing: { label: 'Đang tạo file', tone: 'reserved' },
  completed: { label: 'Sẵn sàng tải', tone: 'occupied' },
  failed: { label: 'Thất bại', tone: 'overdue' },
};

const TEMPLATE_LABELS: Record<ExportTemplateVersion, string> = {
  asm_v1: 'Mẫu ASM / Lưu trú (.xlsx)',
  ct01_summary_v1: 'Tổng hợp tạm trú (.xlsx)',
};

function formatDateVi(isoDate: string | null | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function formatDateTimeVi(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function addYearsIso(baseIso: string | null, years: number): string {
  const base =
    baseIso && /^\d{4}-\d{2}-\d{2}$/.test(baseIso)
      ? new Date(`${baseIso}T00:00:00Z`)
      : new Date();
  const next = new Date(
    Date.UTC(base.getUTCFullYear() + years, base.getUTCMonth(), base.getUTCDate()),
  );
  return next.toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function alertBadgeVariant(
  kind: ComplianceAlertKind,
): 'destructive' | 'secondary' | 'outline' {
  if (kind === 'expired' || kind === 'overdue_30d' || kind === 'deregistration_needed') {
    return 'destructive';
  }
  if (kind === 'expiring_soon' || kind === 'stay_notification_due') {
    return 'secondary';
  }
  return 'outline';
}

export function CompliancePage() {
  const [activeTab, setActiveTab] = React.useState<'residents' | 'exports'>('residents');

  // Data state
  const [residents, setResidents] = React.useState<ApiComplianceResidentItem[]>([]);
  const [summary, setSummary] = React.useState<ApiComplianceSummary | null>(null);
  const [floors, setFloors] = React.useState<number[]>([]);
  const [rooms, setRooms] = React.useState<Array<{ id: string; code: string; floor: number }>>([]);
  const [exportsList, setExportsList] = React.useState<ApiResidenceExportJob[]>([]);

  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = React.useState('');
  const [floorFilter, setFloorFilter] = React.useState<string>('all');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [alertFilter, setAlertFilter] = React.useState<string>('all');

  // Edit sheet state
  const [selectedResident, setSelectedResident] =
    React.useState<ApiComplianceResidentItem | null>(null);
  const [regType, setRegType] = React.useState<RegistrationType>('temporary_residence');
  const [regStatus, setRegStatus] = React.useState<RegistrationStatus>('unregistered');
  const [registeredOn, setRegisteredOn] = React.useState<string | null>(null);
  const [expiresOn, setExpiresOn] = React.useState<string | null>(null);
  const [policeAuthority, setPoliceAuthority] = React.useState('');
  const [declarationCode, setDeclarationCode] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [note, setNote] = React.useState('');
  const [savingSheet, setSavingSheet] = React.useState(false);

  // CT01 print preview state
  const [ct01Data, setCt01Data] = React.useState<ApiCt01Data | null>(null);
  const [loadingCt01Id, setLoadingCt01Id] = React.useState<string | null>(null);

  // Export dialog state
  const [exportDialogOpen, setExportDialogOpen] = React.useState(false);
  const [exportTemplate, setExportTemplate] = React.useState<ExportTemplateVersion>('asm_v1');
  const [exportFloor, setExportFloor] = React.useState<string>('all');
  const [exportRoomId, setExportRoomId] = React.useState<string>('all');
  const [exportStatus, setExportStatus] = React.useState<string>('all');
  const [exportFrom, setExportFrom] = React.useState<string | null>(null);
  const [exportTo, setExportTo] = React.useState<string | null>(null);
  const [exportIncludeDeparted, setExportIncludeDeparted] = React.useState(false);
  const [submittingExport, setSubmittingExport] = React.useState(false);
  const [downloadingJobId, setDownloadingJobId] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      const [resData, expData] = await Promise.all([
        fetchComplianceResidentsApi(),
        fetchResidenceExportsApi(),
      ]);
      setResidents(resData.items);
      setSummary(resData.summary);
      setFloors(resData.filterOptions.floors);
      setRooms(resData.filterOptions.rooms);
      setExportsList(expData);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu đăng ký tạm trú.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  // Poll exports while any job is queued or processing
  const hasPendingExport = React.useMemo(
    () => exportsList.some((j) => j.status === 'queued' || j.status === 'processing'),
    [exportsList],
  );

  React.useEffect(() => {
    if (!hasPendingExport) return;
    const timer = window.setInterval(() => {
      void fetchResidenceExportsApi()
        .then((next) => setExportsList(next))
        .catch(() => undefined);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [hasPendingExport]);

  const filteredResidents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return residents.filter((item) => {
      if (floorFilter !== 'all' && String(item.floor ?? '') !== floorFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (alertFilter !== 'all') {
        if (alertFilter === 'action_needed' && !item.needsAction) return false;
        if (alertFilter !== 'action_needed' && item.alertKind !== alertFilter) return false;
      }
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        (item.roomCode ?? '').toLowerCase().includes(q) ||
        (item.phone ?? '').toLowerCase().includes(q) ||
        (item.declarationCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [alertFilter, floorFilter, residents, searchQuery, statusFilter]);

  const pagination = usePagination(filteredResidents, 10);
  const { setPage: setResidentsPage } = pagination;

  React.useEffect(() => {
    setResidentsPage(1);
  }, [setResidentsPage, searchQuery, floorFilter, statusFilter, alertFilter]);

  const exportRoomsForFloor = React.useMemo(() => {
    if (exportFloor === 'all') return rooms;
    return rooms.filter((r) => String(r.floor) === exportFloor);
  }, [exportFloor, rooms]);

  function openResidentSheet(item: ApiComplianceResidentItem) {
    setSelectedResident(item);
    setRegType(item.registrationType);
    setRegStatus(item.status);
    setRegisteredOn(item.registeredOn);
    setExpiresOn(item.expiresOn);
    setPoliceAuthority(item.policeAuthority ?? '');
    setDeclarationCode(item.declarationCode ?? '');
    setReason(item.reason ?? 'Thuê trọ');
    setNote(item.note ?? '');
  }

  async function handleSaveRegistration(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedResident) return;
    setSavingSheet(true);
    try {
      await upsertResidenceRegistrationApi(selectedResident.residentId, {
        registrationType: regType,
        status: regStatus,
        registeredOn: registeredOn || null,
        expiresOn: expiresOn || null,
        policeAuthority: policeAuthority.trim() || null,
        declarationCode: declarationCode.trim() || null,
        reason: reason.trim() || null,
        note: note.trim() || null,
      });
      toast.add({
        type: 'success',
        title: 'Đã cập nhật trạng thái tạm trú',
        description: `${selectedResident.displayName} — ${STATUS_META[regStatus].label}.`,
      });
      setSelectedResident(null);
      await loadAll(true);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không thể lưu trạng thái tạm trú',
        description: err instanceof Error ? err.message : 'Vui lòng kiểm tra lại thông tin.',
      });
    } finally {
      setSavingSheet(false);
    }
  }

  async function handleOpenCt01(residentId: string) {
    setLoadingCt01Id(residentId);
    try {
      const data = await fetchCt01DataApi(residentId);
      setCt01Data(data);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không thể mở tờ khai CT01',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setLoadingCt01Id(null);
    }
  }

  async function handleCreateExport(event: React.FormEvent) {
    event.preventDefault();
    setSubmittingExport(true);
    try {
      const created = await createResidenceExportApi({
        templateVersion: exportTemplate,
        ...(exportFloor !== 'all' ? { floor: Number(exportFloor) } : {}),
        ...(exportRoomId !== 'all' ? { roomId: exportRoomId } : {}),
        ...(exportStatus !== 'all' ? { status: exportStatus as RegistrationStatus } : {}),
        ...(exportFrom ? { from: exportFrom } : {}),
        ...(exportTo ? { to: exportTo } : {}),
        includeDeparted: exportIncludeDeparted,
      });
      setExportDialogOpen(false);
      setActiveTab('exports');
      toast.add({
        type: 'success',
        title:
          created.status === 'completed'
            ? 'Đã tạo tệp Excel tạm trú'
            : 'Đã tiếp nhận lệnh xuất Excel',
        description:
          created.status === 'completed'
            ? `${created.rowCount} cư dân — sẵn sàng tải xuống.`
            : 'Hệ thống đang tạo tệp bảo vệ, danh sách sẽ tự cập nhật.',
      });
      const latestExports = await fetchResidenceExportsApi();
      setExportsList(latestExports);
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không thể tạo lệnh xuất Excel',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setSubmittingExport(false);
    }
  }

  async function handleDownloadExport(job: ApiResidenceExportJob) {
    setDownloadingJobId(job.id);
    try {
      const res = await downloadResidenceExportApi(job.id);
      toast.add({
        type: 'success',
        title: 'Đang tải xuống tệp Excel',
        description: res.fileName,
      });
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không thể tải tệp Excel',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setDownloadingJobId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Đăng ký tạm trú &amp; lưu trú
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={loading || refreshing}
            onClick={() => void loadAll(true)}
          >
            {refreshing ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCw data-icon="inline-start" className="size-4" />
            )}
            Làm mới
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setExportDialogOpen(true)}
          >
            <FileSpreadsheet data-icon="inline-start" className="size-4" />
            Xuất Excel tạm trú
          </Button>
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Không tải được dữ liệu cư trú</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadAll(false)}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* 1-row KPI summary strip */}
      <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-2 p-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))
        ) : (
          <>
            <div className="p-4">
              <p className="text-xs font-medium text-muted-foreground">Đang cư trú</p>
              <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {summary?.totalActiveResidents ?? 0}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Hợp đồng hiệu lực</p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-muted-foreground">Đã đăng ký tạm trú</p>
              <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {summary?.registeredCount ?? 0}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Đã báo lưu trú: {summary?.notifiedCount ?? 0}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-muted-foreground">Chưa khai báo</p>
              <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {summary?.unregisteredCount ?? 0}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quá 30 ngày: {summary?.overdue30dCount ?? 0}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-muted-foreground">Hết hạn &amp; cần xóa</p>
              <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                {(summary?.expiringOrExpiredCount ?? 0) +
                  (summary?.deregistrationNeededCount ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Cần xóa tạm trú: {summary?.deregistrationNeededCount ?? 0}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Main tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'residents' | 'exports')}
      >
        <TabsList>
          <TabsTrigger value="residents">
            Danh sách cư trú ({residents.length})
          </TabsTrigger>
          <TabsTrigger value="exports">
            Lịch sử xuất Excel ({exportsList.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: RESIDENTS */}
        <TabsContent value="residents" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên cư dân, phòng, SĐT, mã hồ sơ..."
                className="pl-9"
              />
            </div>

            <Select value={floorFilter} onValueChange={setFloorFilter}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Tầng" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả tầng</SelectItem>
                {floors.map((f) => (
                  <SelectItem key={f} value={String(f)}>
                    Tầng {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="unregistered">Chưa khai báo</SelectItem>
                <SelectItem value="notified">Đã báo lưu trú</SelectItem>
                <SelectItem value="registered">Đã đăng ký tạm trú</SelectItem>
                <SelectItem value="deregistered">Đã xóa tạm trú</SelectItem>
              </SelectContent>
            </Select>

            <Select value={alertFilter} onValueChange={setAlertFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Cảnh báo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả nhắc việc</SelectItem>
                <SelectItem value="action_needed">Cần xử lý</SelectItem>
                <SelectItem value="stay_notification_due">Cần báo lưu trú</SelectItem>
                <SelectItem value="overdue_30d">Ở quá 30 ngày</SelectItem>
                <SelectItem value="expiring_soon">Sắp hết hạn</SelectItem>
                <SelectItem value="expired">Đã hết hạn</SelectItem>
                <SelectItem value="deregistration_needed">Cần xóa tạm trú</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {loading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : filteredResidents.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Không có cư dân phù hợp với bộ lọc hiện tại.
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cư dân</TableHead>
                      <TableHead>Phòng</TableHead>
                      <TableHead>Thời hạn ở</TableHead>
                      <TableHead>CCCD</TableHead>
                      <TableHead>Trạng thái khai báo</TableHead>
                      <TableHead>Hạn tạm trú &amp; lưu ý</TableHead>
                      <TableHead className="w-12 text-right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagination.pageItems.map((item) => {
                      const st = STATUS_META[item.status];
                      return (
                        <TableRow
                          key={item.residentId}
                          className="cursor-pointer"
                          onClick={() => openResidentSheet(item)}
                        >
                          <TableCell>
                            <div className="font-medium text-foreground">
                              {item.displayName}
                            </div>
                            <div className="text-xs text-muted-foreground tabular-nums">
                              {item.phone || item.email}
                            </div>
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {item.roomCode ? (
                              <div>
                                <span className="font-medium text-foreground">
                                  {item.roomCode}
                                </span>
                                {item.floor !== null && (
                                  <span className="ml-1.5 text-xs text-muted-foreground">
                                    T{item.floor}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            <div>{formatDateVi(item.startsOn)}</div>
                            <div className="text-muted-foreground">
                              → {formatDateVi(item.endsOn)}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                            {item.maskedNationalId}
                          </TableCell>
                          <TableCell>
                            <StatusIndicator tone={st.tone} label={st.label} />
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col items-start gap-1">
                              {item.expiresOn && (
                                <span className="text-xs text-foreground tabular-nums">
                                  Hạn: {formatDateVi(item.expiresOn)}
                                </span>
                              )}
                              {item.needsAction ? (
                                <Badge variant={alertBadgeVariant(item.alertKind)}>
                                  {item.alertLabel}
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  {item.alertLabel}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell
                            className="text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenuTrigger>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Thao tác cho ${item.displayName}`}
                              >
                                {loadingCt01Id === item.residentId ? (
                                  <Spinner />
                                ) : (
                                  <MoreHorizontal className="size-4" />
                                )}
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuItem
                                  onAction={() => openResidentSheet(item)}
                                >
                                  <Pencil className="size-4" />
                                  Cập nhật trạng thái
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onAction={() => void handleOpenCt01(item.residentId)}
                                >
                                  <FileText className="size-4" />
                                  In tờ khai CT01
                                </DropdownMenuItem>
                              </DropdownMenu>
                            </DropdownMenuTrigger>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                <div className="px-4 pb-4">
                  <TablePagination
                    currentPage={pagination.currentPage}
                    totalPages={pagination.totalPages}
                    totalItems={pagination.totalItems}
                    startIndex={pagination.startIndex}
                    endIndex={pagination.endIndex}
                    onPageChange={pagination.setPage}
                    itemLabel="cư dân"
                  />
                </div>
              </>
            )}
          </div>
        </TabsContent>

        {/* TAB 2: EXPORTS */}
        <TabsContent value="exports" className="mt-3">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {loading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : exportsList.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Chưa có lần xuất Excel tạm trú nào. Nhấn <strong>Xuất Excel tạm trú</strong> để tạo
                tệp đầu tiên.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Biểu mẫu</TableHead>
                    <TableHead>Số cư dân</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Người yêu cầu</TableHead>
                    <TableHead className="text-right">Tải xuống</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exportsList.map((job) => {
                    const meta = EXPORT_STATUS_META[job.status];
                    const busyJob = job.status === 'queued' || job.status === 'processing';
                    return (
                      <TableRow key={job.id}>
                        <TableCell className="text-xs tabular-nums">
                          {formatDateTimeVi(job.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium text-foreground">
                            {TEMPLATE_LABELS[job.templateVersion] ?? job.templateVersion}
                          </div>
                          {job.fileName && (
                            <div className="text-xs text-muted-foreground">
                              {job.fileName}
                            </div>
                          )}
                          {job.errorMessage && (
                            <div className="text-xs text-destructive">
                              {job.errorMessage}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums">{job.rowCount}</TableCell>
                        <TableCell>
                          <div className="inline-flex items-center gap-1.5">
                            {busyJob && <Spinner />}
                            <StatusIndicator tone={meta.tone} label={meta.label} />
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {job.requestedByName}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isDisabled={
                              job.status !== 'completed' ||
                              !job.fileId ||
                              downloadingJobId === job.id
                            }
                            onClick={() => void handleDownloadExport(job)}
                          >
                            {downloadingJobId === job.id ? (
                              <Spinner data-icon="inline-start" />
                            ) : (
                              <Download data-icon="inline-start" className="size-4" />
                            )}
                            Tải .xlsx
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Sheet cập nhật trạng thái tạm trú */}
      <Sheet
        open={Boolean(selectedResident)}
        onOpenChange={(open) => {
          if (!open) setSelectedResident(null);
        }}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {selectedResident && (
            <form onSubmit={handleSaveRegistration} className="flex h-full flex-col">
              <SheetHeader>
                <SheetTitle>{selectedResident.displayName}</SheetTitle>
                <SheetDescription>
                  {selectedResident.roomCode
                    ? `Phòng ${selectedResident.roomCode}${selectedResident.floor !== null ? ` · Tầng ${selectedResident.floor}` : ''}`
                    : 'Chưa gắn phòng hiện tại'}{' '}
                  · {selectedResident.phone || selectedResident.email}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 space-y-4 px-4 py-2">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3">
                  <div className="space-y-0.5 text-xs">
                    <div className="font-medium text-foreground">
                      CCCD: <span className="font-mono">{selectedResident.maskedNationalId}</span>
                    </div>
                    <div className="text-muted-foreground tabular-nums">
                      Hợp đồng: {formatDateVi(selectedResident.startsOn)} →{' '}
                      {formatDateVi(selectedResident.endsOn)}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    isDisabled={loadingCt01Id === selectedResident.residentId}
                    onClick={() => void handleOpenCt01(selectedResident.residentId)}
                  >
                    {loadingCt01Id === selectedResident.residentId ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <FileText data-icon="inline-start" className="size-4" />
                    )}
                    In tờ khai CT01
                  </Button>
                </div>

                {selectedResident.needsAction && (
                  <Badge variant={alertBadgeVariant(selectedResident.alertKind)}>
                    {selectedResident.alertLabel}
                  </Badge>
                )}

                <Field>
                  <FieldLabel>Hình thức khai báo</FieldLabel>
                  <ToggleGroup
                    value={[regType]}
                    onValueChange={(vals) => {
                      const next = vals[0] as RegistrationType | undefined;
                      if (next) setRegType(next);
                    }}
                    variant="outline"
                    size="sm"
                    spacing={0}
                    className="w-full"
                  >
                    <ToggleGroupItem value="temporary_residence" className="flex-1">
                      Đăng ký tạm trú (≥ 30 ngày)
                    </ToggleGroupItem>
                    <ToggleGroupItem value="stay_notification" className="flex-1">
                      Thông báo lưu trú (&lt; 30 ngày)
                    </ToggleGroupItem>
                  </ToggleGroup>
                </Field>

                <Field>
                  <FieldLabel>Trạng thái khai báo</FieldLabel>
                  <Select
                    value={regStatus}
                    onValueChange={(v) => {
                      const next = v as RegistrationStatus;
                      setRegStatus(next);
                      if (
                        (next === 'registered' || next === 'notified') &&
                        !registeredOn
                      ) {
                        setRegisteredOn(todayIso());
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unregistered">Chưa khai báo</SelectItem>
                      <SelectItem value="notified">Đã thông báo lưu trú</SelectItem>
                      <SelectItem value="registered">Đã đăng ký tạm trú</SelectItem>
                      <SelectItem value="deregistered">Đã xóa đăng ký tạm trú</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>Ngày đăng ký / thông báo</FieldLabel>
                    <DatePicker
                      value={registeredOn}
                      onChange={setRegisteredOn}
                      clearable
                      placeholder="Chọn ngày"
                    />
                  </Field>

                  <Field>
                    <div className="flex items-center justify-between">
                      <FieldLabel>Hạn tạm trú</FieldLabel>
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() =>
                            setExpiresOn(addYearsIso(registeredOn || todayIso(), 1))
                          }
                        >
                          +1 năm
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() =>
                            setExpiresOn(addYearsIso(registeredOn || todayIso(), 2))
                          }
                        >
                          +2 năm
                        </Button>
                      </div>
                    </div>
                    <DatePicker
                      value={expiresOn}
                      onChange={setExpiresOn}
                      clearable
                      placeholder="Tối đa 2 năm"
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="police-authority">Công an xã / phường tiếp nhận</FieldLabel>
                  <Input
                    id="police-authority"
                    value={policeAuthority}
                    onChange={(e) => setPoliceAuthority(e.target.value)}
                    placeholder="VD: Công an Phường Linh Trung"
                    maxLength={160}
                  />
                </Field>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="declaration-code">Mã hồ sơ DVC / VNeID</FieldLabel>
                    <Input
                      id="declaration-code"
                      value={declarationCode}
                      onChange={(e) => setDeclarationCode(e.target.value)}
                      placeholder="Tùy chọn"
                      maxLength={64}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="stay-reason">Lý do lưu trú</FieldLabel>
                    <Input
                      id="stay-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Thuê trọ / Học tập / Làm việc"
                      maxLength={160}
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="compliance-note">Ghi chú</FieldLabel>
                  <Textarea
                    id="compliance-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    maxLength={500}
                    placeholder="Ghi chú hồ sơ, lần gia hạn hoặc lý do xóa tạm trú..."
                  />
                </Field>
              </div>

              <SheetFooter className="border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedResident(null)}
                >
                  Đóng
                </Button>
                <Button type="submit" isDisabled={savingSheet}>
                  {savingSheet && <Spinner data-icon="inline-start" />}
                  Lưu trạng thái
                </Button>
              </SheetFooter>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* Dialog xuất Excel tạm trú */}
      <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen} className="max-w-lg">
        <form onSubmit={handleCreateExport} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Xuất Excel khai báo tạm trú</DialogTitle>
            <DialogDescription>
              Tệp .xlsx chứa số CCCD giải mã, lưu bảo vệ và chỉ Admin được tải qua liên kết có thời hạn.
            </DialogDescription>
          </DialogHeader>

          <Field>
            <FieldLabel>Biểu mẫu xuất</FieldLabel>
            <ToggleGroup
              value={[exportTemplate]}
              onValueChange={(vals) => {
                const next = vals[0] as ExportTemplateVersion | undefined;
                if (next) setExportTemplate(next);
              }}
              variant="outline"
              size="sm"
              spacing={0}
              className="w-full"
            >
              <ToggleGroupItem value="asm_v1" className="flex-1">
                Mẫu ASM / Lưu trú
              </ToggleGroupItem>
              <ToggleGroupItem value="ct01_summary_v1" className="flex-1">
                Tổng hợp tạm trú
              </ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>
              Các trường chưa có trong hệ thống (ngày sinh, giới tính, nơi thường trú) sẽ để trống để điền bổ sung.
            </FieldDescription>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel>Lọc theo tầng</FieldLabel>
              <Select
                value={exportFloor}
                onValueChange={(v) => {
                  setExportFloor(v);
                  setExportRoomId('all');
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả tầng</SelectItem>
                  {floors.map((f) => (
                    <SelectItem key={f} value={String(f)}>
                      Tầng {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>Lọc theo phòng</FieldLabel>
              <Select value={exportRoomId} onValueChange={setExportRoomId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả phòng</SelectItem>
                  {exportRoomsForFloor.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.code} (Tầng {r.floor})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field>
            <FieldLabel>Trạng thái khai báo</FieldLabel>
            <Select value={exportStatus} onValueChange={setExportStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="unregistered">Chưa khai báo</SelectItem>
                <SelectItem value="notified">Đã báo lưu trú</SelectItem>
                <SelectItem value="registered">Đã đăng ký tạm trú</SelectItem>
                <SelectItem value="deregistered">Đã xóa tạm trú</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel>Nhận phòng từ ngày</FieldLabel>
              <DatePicker
                value={exportFrom}
                onChange={setExportFrom}
                clearable
                placeholder="Không giới hạn"
              />
            </Field>
            <Field>
              <FieldLabel>Đến ngày</FieldLabel>
              <DatePicker
                value={exportTo}
                onChange={setExportTo}
                clearable
                placeholder="Không giới hạn"
              />
            </Field>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
            <label htmlFor="export-include-departed" className="text-sm text-foreground">
              Gồm cả cư dân đã kết thúc hợp đồng
            </label>
            <Switch
              id="export-include-departed"
              checked={exportIncludeDeparted}
              onCheckedChange={setExportIncludeDeparted}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setExportDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" isDisabled={submittingExport}>
              {submittingExport && <Spinner data-icon="inline-start" />}
              Tạo tệp Excel
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Bản xem trước & in Mẫu CT01 */}
      {ct01Data && (
        <Ct01DeclarationPreview data={ct01Data} onClose={() => setCt01Data(null)} />
      )}
    </div>
  );
}
