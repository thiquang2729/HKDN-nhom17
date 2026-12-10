import * as React from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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
import { toast } from '@/components/ui/toast';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import {
  fetchStaffOverviewApi,
  inviteStaffApi,
  removeStaffApi,
  type StaffFacilityOption,
  type StaffMemberItem,
  type StaffMemberStatus,
  type StaffRoleOption,
  updateStaffApi,
} from '@/features/admin/lib/staff-api';
import { cn } from '@/lib/utils';

type StatusFilter = 'all' | StaffMemberStatus;
type RoleFilter = 'all' | string;

interface StaffFormState {
  displayName: string;
  email: string;
  password: string;
  roleCode: string;
  facilityIds: string[];
}

const STATUS_META: Record<StaffMemberStatus, { label: string; tone: StatusTone }> = {
  active: { label: 'Đang hoạt động', tone: 'occupied' },
  invited: { label: 'Chờ lời mời', tone: 'expiring' },
  suspended: { label: 'Đang đình chỉ', tone: 'overdue' },
  revoked: { label: 'Đã thu hồi', tone: 'neutral' },
};

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Hoạt động' },
  { value: 'invited', label: 'Chờ mời' },
  { value: 'suspended', label: 'Đình chỉ' },
  { value: 'revoked', label: 'Đã thu hồi' },
];

export function StaffPage() {
  const [members, setMembers] = React.useState<StaffMemberItem[]>([]);
  const [roles, setRoles] = React.useState<StaffRoleOption[]>([]);
  const [facilities, setFacilities] = React.useState<StaffFacilityOption[]>([]);
  const [canManage, setCanManage] = React.useState(false);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = React.useState<RoleFilter>('all');

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [formMode, setFormMode] = React.useState<'create' | 'edit' | null>(null);
  const [editingMember, setEditingMember] = React.useState<StaffMemberItem | null>(null);
  const [form, setForm] = React.useState<StaffFormState>({
    displayName: '',
    email: '',
    password: '',
    roleCode: 'manager',
    facilityIds: [],
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const [updatingStatusId, setUpdatingStatusId] = React.useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<StaffMemberItem | null>(null);
  const [isRevoking, setIsRevoking] = React.useState(false);

  const loadData = React.useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    setLoadError(null);
    try {
      const overview = await fetchStaffOverviewApi();
      setMembers(overview.members);
      setRoles(overview.roles);
      setFacilities(overview.facilities);
      setCanManage(overview.canManage);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Không tải được danh sách nhân sự.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const roleNameMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const role of roles) {
      map.set(role.code, role.name);
    }
    return map;
  }, [roles]);

  const facilityMap = React.useMemo(() => {
    const map = new Map<string, StaffFacilityOption>();
    for (const facility of facilities) {
      map.set(facility.id, facility);
    }
    return map;
  }, [facilities]);

  const assignableRoles = React.useMemo(
    () => roles.filter((role) => role.assignable !== false),
    [roles],
  );

  const defaultAssignableRoleCode = assignableRoles[0]?.code ?? 'manager';

  const summary = React.useMemo(() => {
    let active = 0;
    let invited = 0;
    let restricted = 0;
    let adminCount = 0;
    let managerCount = 0;

    for (const item of members) {
      if (item.status === 'active') active += 1;
      else if (item.status === 'invited') invited += 1;
      else restricted += 1;

      if (item.role === 'landlord') adminCount += 1;
      else if (item.role === 'manager') managerCount += 1;
    }

    return {
      total: members.length,
      active,
      invited,
      restricted,
      adminCount,
      managerCount,
    };
  }, [members]);

  const filteredMembers = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return members.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (roleFilter !== 'all' && item.role !== roleFilter) return false;
      if (!query) return true;
      const inName = item.displayName.toLowerCase().includes(query);
      const inEmail = (item.email ?? '').toLowerCase().includes(query);
      return inName || inEmail;
    });
  }, [members, searchQuery, statusFilter, roleFilter]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems,
    setPage,
  } = usePagination(filteredMembers, 10);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || roleFilter !== 'all';

  const selectedMember = React.useMemo(
    () => members.find((item) => item.id === selectedId) ?? null,
    [members, selectedId],
  );

  const canManageMember = React.useCallback(
    (item: StaffMemberItem) => canManage && item.role === 'manager',
    [canManage],
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setRoleFilter('all');
    setPage(1);
  };

  const openCreateDialog = () => {
    setEditingMember(null);
    setFormError(null);
    setForm({
      displayName: '',
      email: '',
      password: '',
      roleCode: defaultAssignableRoleCode,
      facilityIds: facilities.length === 1 ? [facilities[0]!.id] : [],
    });
    setFormMode('create');
  };

  const openEditDialog = (item: StaffMemberItem) => {
    if (!canManageMember(item)) return;
    setEditingMember(item);
    setFormError(null);
    setForm({
      displayName: item.displayName,
      email: item.email ?? '',
      password: '',
      roleCode: item.role,
      facilityIds:
        item.facilityIds.length > 0
          ? item.facilityIds
          : facilities.length === 1
            ? [facilities[0]!.id]
            : [],
    });
    setFormMode('edit');
  };

  const handleToggleFacility = (facilityId: string, checked: boolean) => {
    setForm((current) => ({
      ...current,
      facilityIds: checked
        ? Array.from(new Set([...current.facilityIds, facilityId]))
        : current.facilityIds.filter((id) => id !== facilityId),
    }));
  };

  const handleSubmitForm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const trimmedName = form.displayName.trim();
    if (trimmedName.length < 2) {
      setFormError('Họ và tên cần ít nhất 2 ký tự.');
      return;
    }

    if (formMode === 'create' && !form.email.trim()) {
      setFormError('Vui lòng nhập email đăng nhập.');
      return;
    }

    if (formMode === 'create' && form.password && form.password.length < 12) {
      setFormError('Mật khẩu khởi tạo cần ít nhất 12 ký tự.');
      return;
    }

    if (form.facilityIds.length === 0) {
      setFormError('Vui lòng chọn ít nhất một cơ sở phụ trách.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (formMode === 'create') {
        const result = await inviteStaffApi({
          displayName: trimmedName,
          email: form.email,
          ...(form.password ? { password: form.password } : {}),
          roleCode: form.roleCode,
          facilityIds: form.facilityIds,
        });
        toast.add({
          type: 'success',
          title: result.accountCreated
            ? 'Đã tạo tài khoản nhân sự'
            : 'Đã gửi lời mời nhân sự',
          description: result.email,
        });
      } else if (editingMember) {
        await updateStaffApi(editingMember.id, {
          displayName: trimmedName,
          roleCode: form.roleCode,
          facilityIds: form.facilityIds,
        });
        toast.add({
          type: 'success',
          title: 'Đã cập nhật nhân sự',
          description: trimmedName,
        });
      }
      setFormMode(null);
      setEditingMember(null);
      await loadData(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Không lưu được thông tin nhân sự.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStatus = async (
    item: StaffMemberItem,
    nextStatus: 'active' | 'suspended',
  ) => {
    if (!canManageMember(item) || updatingStatusId) return;
    setUpdatingStatusId(item.id);
    try {
      await updateStaffApi(item.id, { status: nextStatus });
      toast.add({
        type: nextStatus === 'active' ? 'success' : 'info',
        title:
          nextStatus === 'active'
            ? 'Đã kích hoạt lại nhân sự'
            : 'Đã đình chỉ nhân sự',
        description: item.displayName,
      });
      await loadData(false);
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không cập nhật được trạng thái',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget || isRevoking) return;
    const target = revokeTarget;
    setIsRevoking(true);
    try {
      await removeStaffApi(target.id);
      toast.add({
        type: 'info',
        title: 'Đã thu hồi quyền nhân sự',
        description: target.displayName,
      });
      setRevokeTarget(null);
      await loadData(false);
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể thu hồi quyền',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
      setRevokeTarget(null);
    } finally {
      setIsRevoking(false);
    }
  };

  const primaryFacilityName = facilities[0]?.name;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Nhân sự{primaryFacilityName ? ` · ${primaryFacilityName}` : ''}
          </h2>
          {!isLoading && !canManage && (
            <Badge variant="outline">Chỉ xem</Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={isRefreshing}
            onClick={() => void loadData(true)}
          >
            {isRefreshing ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <RefreshCw data-icon="inline-start" aria-hidden="true" />
            )}
            Làm mới
          </Button>
          {canManage && (
            <Button type="button" size="sm" onClick={openCreateDialog}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm nhân sự
            </Button>
          )}
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được danh sách nhân sự</AlertTitle>
          <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void loadData(true)}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 divide-x divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2 p-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 divide-x divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Tổng nhân sự</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.total}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {summary.adminCount} Admin · {summary.managerCount} Manager
            </p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Đang hoạt động</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.active}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Có quyền truy cập</p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Chờ lời mời</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.invited}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Chưa xác nhận</p>
          </div>

          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Đình chỉ / Thu hồi</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.restricted}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Đã khóa phiên</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo họ tên hoặc email..."
            aria-label="Tìm kiếm nhân sự"
            className="h-9 pl-9"
          />
        </div>

        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          value={[statusFilter]}
          onValueChange={(values) => {
            const next = (values[0] as StatusFilter | undefined) ?? 'all';
            setStatusFilter(next);
            setPage(1);
          }}
        >
          {STATUS_FILTER_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className="h-9 px-3 text-xs font-medium"
            >
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <Select
          value={roleFilter}
          onValueChange={(value) => {
            setRoleFilter(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-9 w-[160px]" aria-label="Lọc theo vai trò">
            <SelectValue placeholder="Tất cả vai trò" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả vai trò</SelectItem>
            {roles.map((role) => (
              <SelectItem key={role.code} value={role.code}>
                {role.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            className="h-9 px-3 text-xs text-muted-foreground hover:text-foreground"
            onClick={handleResetFilters}
          >
            <RotateCcw data-icon="inline-start" aria-hidden="true" />
            Đặt lại
          </Button>
        )}
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
          <CardTitle className="text-sm font-semibold text-foreground">
            Danh sách nhân sự
          </CardTitle>
          <span className="text-xs text-muted-foreground tabular-nums">
            {totalItems} tài khoản
          </span>
        </CardHeader>

        <CardContent className="px-5 py-0">
          {isLoading ? (
            <div className="space-y-3 py-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="grid grid-cols-6 items-center gap-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="ml-auto h-7 w-7" />
                </div>
              ))}
            </div>
          ) : pageItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <UserPlus className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-foreground">
                {hasActiveFilters
                  ? 'Không tìm thấy nhân sự phù hợp'
                  : 'Chưa có nhân sự trong cơ sở'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasActiveFilters
                  ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc đang chọn.'
                  : 'Thêm nhân sự Manager để phối hợp vận hành phòng, cư dân và hóa đơn.'}
              </p>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={handleResetFilters}
                >
                  Đặt lại bộ lọc
                </Button>
              ) : (
                canManage && (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4"
                    onClick={openCreateDialog}
                  >
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    Thêm nhân sự
                  </Button>
                )
              )}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-0">Họ và tên</TableHead>
                    <TableHead>Email đăng nhập</TableHead>
                    <TableHead>Vai trò</TableHead>
                    <TableHead>Cơ sở phụ trách</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="w-12 pr-0 text-right">
                      <span className="sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageItems.map((item) => {
                    const isSelected = selectedId === item.id;
                    const roleLabel = roleNameMap.get(item.role) ?? item.role;
                    const statusMeta = STATUS_META[item.status];
                    const editable = canManageMember(item);
                    const isRowUpdating = updatingStatusId === item.id;

                    return (
                      <TableRow
                        key={item.id}
                        data-state={isSelected ? 'selected' : undefined}
                        onClick={() => setSelectedId(item.id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected && 'bg-primary/[0.04]',
                        )}
                      >
                        <TableCell className="pl-0 font-medium text-foreground">
                          {item.displayName}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {item.email ?? '—'}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={item.role === 'landlord' ? 'default' : 'secondary'}
                          >
                            {item.role === 'landlord' && (
                              <ShieldCheck data-icon="inline-start" aria-hidden="true" />
                            )}
                            {roleLabel}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {item.facilityIds.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {item.facilityIds.map((id) => (
                                <Badge key={id} variant="outline">
                                  <Building2 data-icon="inline-start" aria-hidden="true" />
                                  {facilityMap.get(id)?.name ?? id}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusIndicator
                            label={statusMeta.label}
                            tone={statusMeta.tone}
                          />
                        </TableCell>
                        <TableCell
                          className="pr-0 text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thao tác với ${item.displayName}`}
                              isDisabled={isRowUpdating}
                            >
                              {isRowUpdating ? (
                                <Spinner aria-hidden="true" />
                              ) : (
                                <MoreHorizontal aria-hidden="true" />
                              )}
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuItem
                                onAction={() => setSelectedId(item.id)}
                              >
                                <Eye aria-hidden="true" />
                                Xem chi tiết
                              </DropdownMenuItem>
                              {editable && (
                                <>
                                  <DropdownMenuItem
                                    onAction={() => openEditDialog(item)}
                                  >
                                    <Pencil aria-hidden="true" />
                                    Chỉnh sửa
                                  </DropdownMenuItem>
                                  {item.status === 'active' && (
                                    <DropdownMenuItem
                                      onAction={() =>
                                        void handleUpdateStatus(item, 'suspended')
                                      }
                                    >
                                      <PauseCircle aria-hidden="true" />
                                      Đình chỉ
                                    </DropdownMenuItem>
                                  )}
                                  {(item.status === 'suspended' ||
                                    item.status === 'revoked') && (
                                    <DropdownMenuItem
                                      onAction={() =>
                                        void handleUpdateStatus(item, 'active')
                                      }
                                    >
                                      <PlayCircle aria-hidden="true" />
                                      Kích hoạt lại
                                    </DropdownMenuItem>
                                  )}
                                  {item.status !== 'revoked' && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onAction={() => setRevokeTarget(item)}
                                      >
                                        <Trash2 aria-hidden="true" />
                                        Thu hồi quyền
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </>
                              )}
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className="pb-4">
                <TablePagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  itemLabel="nhân sự"
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Sheet
        open={selectedMember !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <SheetContent className="sm:max-w-md">
          {selectedMember && (
            <>
              <SheetHeader className="border-b border-border pb-4">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      selectedMember.role === 'landlord' ? 'default' : 'secondary'
                    }
                  >
                    {roleNameMap.get(selectedMember.role) ?? selectedMember.role}
                  </Badge>
                  <StatusIndicator
                    label={STATUS_META[selectedMember.status].label}
                    tone={STATUS_META[selectedMember.status].tone}
                  />
                </div>
                <SheetTitle className="mt-1 text-lg">
                  {selectedMember.displayName}
                </SheetTitle>
                <SheetDescription>
                  {selectedMember.email ?? 'Chưa có email đăng nhập'}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 space-y-5 overflow-y-auto px-4 py-2">
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Vai trò</span>
                    <span className="font-medium text-foreground">
                      {roleNameMap.get(selectedMember.role) ?? selectedMember.role}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Trạng thái</span>
                    <StatusIndicator
                      label={STATUS_META[selectedMember.status].label}
                      tone={STATUS_META[selectedMember.status].tone}
                    />
                  </div>
                  <Separator />
                  <div className="space-y-2">
                    <span className="text-muted-foreground">Cơ sở phụ trách</span>
                    {selectedMember.facilityIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedMember.facilityIds.map((id) => (
                          <Badge key={id} variant="outline">
                            <Building2 data-icon="inline-start" aria-hidden="true" />
                            {facilityMap.get(id)?.name ?? id}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">Không có cơ sở đang gán</p>
                    )}
                  </div>
                </div>

                <Alert>
                  <ShieldCheck aria-hidden="true" />
                  <AlertTitle>Phạm vi phân quyền</AlertTitle>
                  <AlertDescription>
                    {selectedMember.role === 'landlord'
                      ? 'Tài khoản Admin có toàn quyền quản trị cơ sở và được bảo vệ, không chỉnh sửa tại màn hình này.'
                      : 'Manager vận hành phòng, cư dân, chỉ số điện nước, hóa đơn, công nợ, sự cố và thông báo; không xem báo cáo doanh thu, sổ quỹ hay sửa hợp đồng đã lưu.'}
                  </AlertDescription>
                </Alert>
              </div>

              {canManageMember(selectedMember) && (
                <SheetFooter className="border-t border-border pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openEditDialog(selectedMember)}
                    >
                      <Pencil data-icon="inline-start" aria-hidden="true" />
                      Chỉnh sửa
                    </Button>
                    {selectedMember.status === 'active' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        isDisabled={updatingStatusId === selectedMember.id}
                        onClick={() =>
                          void handleUpdateStatus(selectedMember, 'suspended')
                        }
                      >
                        {updatingStatusId === selectedMember.id ? (
                          <Spinner data-icon="inline-start" aria-hidden="true" />
                        ) : (
                          <PauseCircle data-icon="inline-start" aria-hidden="true" />
                        )}
                        Đình chỉ
                      </Button>
                    ) : (
                      (selectedMember.status === 'suspended' ||
                        selectedMember.status === 'revoked') && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          isDisabled={updatingStatusId === selectedMember.id}
                          onClick={() =>
                            void handleUpdateStatus(selectedMember, 'active')
                          }
                        >
                          {updatingStatusId === selectedMember.id ? (
                            <Spinner data-icon="inline-start" aria-hidden="true" />
                          ) : (
                            <PlayCircle data-icon="inline-start" aria-hidden="true" />
                          )}
                          Kích hoạt lại
                        </Button>
                      )
                    )}
                  </div>
                  {selectedMember.status !== 'revoked' && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setRevokeTarget(selectedMember)}
                    >
                      <Trash2 data-icon="inline-start" aria-hidden="true" />
                      Thu hồi quyền truy cập
                    </Button>
                  )}
                </SheetFooter>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>

      <Dialog
        open={formMode !== null}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setFormMode(null);
            setEditingMember(null);
            setFormError(null);
          }
        }}
        className="max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>
            {formMode === 'create' ? 'Thêm nhân sự' : 'Chỉnh sửa nhân sự'}
          </DialogTitle>
          <DialogDescription>
            {formMode === 'create'
              ? 'Tạo tài khoản Manager mới hoặc gửi lời mời tới email đã có tài khoản.'
              : 'Cập nhật họ tên và phạm vi cơ sở phụ trách của nhân sự.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmitForm} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="staff-display-name">Họ và tên</FieldLabel>
              <Input
                id="staff-display-name"
                required
                minLength={2}
                maxLength={120}
                value={form.displayName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                placeholder="Nguyễn Văn An"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="staff-email">Email đăng nhập</FieldLabel>
              <Input
                id="staff-email"
                type="email"
                required={formMode === 'create'}
                readOnly={formMode === 'edit'}
                disabled={formMode === 'edit'}
                maxLength={254}
                value={form.email}
                onChange={(event) =>
                  setForm((current) => ({ ...current, email: event.target.value }))
                }
                placeholder="an@example.com"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="staff-role">Vai trò</FieldLabel>
              <Select
                value={form.roleCode}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, roleCode: value }))
                }
              >
                <SelectTrigger id="staff-role" className="w-full">
                  <SelectValue placeholder="Chọn vai trò" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem
                      key={role.code}
                      value={role.code}
                      disabled={role.assignable === false}
                    >
                      {role.name}
                      {role.assignable === false ? ' (Bảo vệ)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {formMode === 'create' && (
              <Field>
                <FieldLabel htmlFor="staff-password">Mật khẩu khởi tạo</FieldLabel>
                <Input
                  id="staff-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  value={form.password}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, password: event.target.value }))
                  }
                  placeholder="Tối thiểu 12 ký tự"
                />
                <FieldDescription>
                  Bắt buộc với email mới; để trống nếu email đã có tài khoản.
                </FieldDescription>
              </Field>
            )}
          </div>

          <Field>
            <FieldLabel>Cơ sở phụ trách</FieldLabel>
            {facilities.length === 0 ? (
              <FieldError>
                Tổ chức chưa có cơ sở hoạt động để phân công nhân sự.
              </FieldError>
            ) : (
              <div className="space-y-2">
                {facilities.map((facility) => {
                  const checked = form.facilityIds.includes(facility.id);
                  return (
                    <div
                      key={facility.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {facility.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{facility.code}</p>
                      </div>
                      <Switch
                        checked={checked}
                        onCheckedChange={(value) =>
                          handleToggleFacility(facility.id, value)
                        }
                        aria-label={`Phân công cơ sở ${facility.name}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </Field>

          {formError && (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              isDisabled={isSaving}
              onClick={() => {
                setFormMode(null);
                setEditingMember(null);
                setFormError(null);
              }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              isDisabled={isSaving || facilities.length === 0}
            >
              {isSaving && <Spinner data-icon="inline-start" aria-hidden="true" />}
              {formMode === 'create' ? 'Tạo hoặc gửi lời mời' : 'Lưu thay đổi'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <AlertDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isRevoking) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Thu hồi quyền nhân sự?</AlertDialogTitle>
            <AlertDialogDescription>
              Thu hồi quyền truy cập cơ sở của{' '}
              <span className="font-medium text-foreground">
                {revokeTarget?.displayName}
              </span>
              . Tài khoản và lịch sử hoạt động vẫn được giữ lại, toàn bộ phiên đăng nhập
              hiện tại sẽ bị đăng xuất.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRevoking}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isRevoking}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmRevoke();
              }}
            >
              {isRevoking && <Spinner data-icon="inline-start" aria-hidden="true" />}
              Thu hồi quyền
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
