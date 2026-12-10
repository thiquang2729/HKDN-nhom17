'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import Link from '@/ported/compat/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { useToast } from '@/ported/components/toast-provider';

type Resident = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  status: 'active' | 'inactive' | 'archived';
  roomCode: string | null;
  startsOn?: string | null;
  endsOn?: string | null;
};

type ResidentFilter = 'all' | 'assigned' | 'unassigned' | 'archived';

const RESIDENT_FILTER_OPTIONS: { value: ResidentFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'assigned', label: 'Đang có phòng' },
  { value: 'unassigned', label: 'Chưa có phòng' },
  { value: 'archived', label: 'Đã lưu trữ' },
];

const API = '/api/v1';
const AUTH_ORIGIN = window.location.origin;

export default function ResidentsPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [residentFilter, setResidentFilter] = useState<ResidentFilter>('all');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Resident | null>(null);
  const [form, setForm] = useState({
    displayName: '',
    email: '',
    phone: '',
    password: '',
    nationalId: '',
  });
  const { notify } = useToast();

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const tenantId = localStorage.getItem('hkdn_tenant_id');
    if (!tenantId) {
      throw new Error('Chưa chọn tổ chức. Hãy đăng nhập lại hoặc chọn tổ chức.');
    }
    const response = await fetch(API + path, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': tenantId,
        ...init.headers,
      },
    });
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Yêu cầu không thành công.');
    return result;
  }, []);

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setIsRefreshing(true);
      else setIsLoading(true);
      setError('');
      try {
        const result = await request('/me/residents');
        setResidents(result?.data ?? []);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không tải được danh sách cư dân.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [request],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const summary = useMemo(() => {
    let assigned = 0;
    let unassigned = 0;
    let archived = 0;
    for (const item of residents) {
      if (item.status === 'archived') {
        archived += 1;
        continue;
      }
      if (item.roomCode) assigned += 1;
      else unassigned += 1;
    }
    return {
      total: residents.length,
      assigned,
      unassigned,
      archived,
    };
  }, [residents]);

  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('vi');
    return residents.filter((item) => {
      if (residentFilter === 'assigned' && (item.status === 'archived' || !item.roomCode)) return false;
      if (residentFilter === 'unassigned' && (item.status === 'archived' || Boolean(item.roomCode))) return false;
      if (residentFilter === 'archived' && item.status !== 'archived') return false;
      if (!q) return true;
      return (
        item.displayName.toLocaleLowerCase('vi').includes(q) ||
        (item.email ?? '').toLocaleLowerCase('vi').includes(q) ||
        (item.phone ?? '').toLocaleLowerCase('vi').includes(q) ||
        (item.roomCode ?? '').toLocaleLowerCase('vi').includes(q)
      );
    });
  }, [residents, searchQuery, residentFilter]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems,
    setPage,
  } = usePagination(filteredResidents, 10);

  const hasActiveFilters = searchQuery.trim() !== '' || residentFilter !== 'all';

  function handleResetFilters() {
    setSearchQuery('');
    setResidentFilter('all');
    setPage(1);
  }

  function openCreate() {
    setEditing(null);
    setForm({ displayName: '', email: '', phone: '', password: '', nationalId: '' });
    setError('');
    setModal('create');
  }

  function openEdit(resident: Resident) {
    if (resident.status === 'archived') return;
    setEditing(resident);
    setForm({
      displayName: resident.displayName,
      email: resident.email || '',
      phone: resident.phone || '',
      password: '',
      nationalId: '',
    });
    setError('');
    setModal('edit');
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (modal === 'create') {
        await request('/me/residents', { method: 'POST', body: JSON.stringify(form) });
        notify('Đã tạo hồ sơ cư dân. Bạn có thể chọn cư dân này khi đặt cọc hoặc thêm ở ghép trong mục Phòng.');
      } else if (editing) {
        await request(`/me/residents/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            displayName: form.displayName,
            email: form.email,
            phone: form.phone,
            ...(form.password ? { password: form.password } : {}),
          }),
        });
        notify(
          form.password
            ? 'Đã cập nhật thông tin và mật khẩu cư dân. Các phiên đăng nhập cũ đã bị kết thúc.'
            : 'Đã cập nhật thông tin cư dân.',
        );
      }
      setModal(null);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được hồ sơ cư dân.');
    } finally {
      setSaving(false);
    }
  }

  async function archive(resident: Resident) {
    if (
      !window.confirm(
        `Lưu trữ hồ sơ cư dân ${resident.displayName}? Lịch sử hợp đồng và giao dịch sẽ được giữ lại.`,
      )
    ) {
      return;
    }
    setError('');
    try {
      await request(`/me/residents/${resident.id}`, { method: 'DELETE' });
      notify('Đã lưu trữ cư dân và ngừng quyền truy cập.');
      await load(true);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : 'Không lưu trữ được hồ sơ cư dân.', 'error');
    }
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Cư dân</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={isRefreshing || isLoading}
            onClick={() => void load(true)}
          >
            {isRefreshing ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCw data-icon="inline-start" aria-hidden="true" />
            )}
            Làm mới
          </Button>
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Thêm cư dân
          </Button>
        </div>
      </div>

      {error && !modal && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2 p-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Tổng cư dân</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.total}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Tất cả hồ sơ</p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Đang có phòng</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.assigned}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Đang cư trú</p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Chưa có phòng</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.unassigned}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Sẵn sàng gán phòng</p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Đã lưu trữ</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.archived}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Ngừng truy cập</p>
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
            placeholder="Tìm họ tên, email, SĐT hoặc phòng..."
            aria-label="Tìm kiếm cư dân"
            className="h-9 bg-card pl-9"
          />
        </div>

        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          value={[residentFilter]}
          onValueChange={(values) => {
            const next = (values[0] as ResidentFilter | undefined) ?? 'all';
            setResidentFilter(next);
            setPage(1);
          }}
        >
          {RESIDENT_FILTER_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className="h-9 px-3 text-xs font-medium"
            >
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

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
          <CardTitle className="text-sm font-semibold text-foreground">Danh sách cư dân</CardTitle>
          <span className="text-xs text-muted-foreground tabular-nums">{totalItems} hồ sơ</span>
        </CardHeader>

        <CardContent className="px-5 py-0">
          {isLoading ? (
            <div className="space-y-3 py-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="grid grid-cols-5 items-center gap-4">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="ml-auto h-7 w-7" />
                </div>
              ))}
            </div>
          ) : pageItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-foreground">
                {hasActiveFilters ? 'Không tìm thấy cư dân phù hợp' : 'Chưa có hồ sơ cư dân'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasActiveFilters
                  ? 'Thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc đang chọn.'
                  : 'Thêm hồ sơ cư dân để đặt cọc, ký hợp đồng hoặc thêm ở ghép tại mục Phòng.'}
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
                <Button type="button" size="sm" className="mt-4" onClick={openCreate}>
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Thêm cư dân
                </Button>
              )}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cư dân</TableHead>
                    <TableHead>Số điện thoại</TableHead>
                    <TableHead>Phòng đang ở</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="w-[60px] text-right">
                      <span className="sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageItems.map((resident) => (
                    <TableRow key={resident.id}>
                      <TableCell>
                        <div className="font-medium text-foreground">{resident.displayName}</div>
                        <div className="text-xs text-muted-foreground">
                          {resident.email || 'Chưa có email'}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums text-foreground">
                        {resident.phone || '—'}
                      </TableCell>
                      <TableCell>
                        {resident.roomCode ? (
                          <Badge variant="secondary">{resident.roomCode}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Chưa có phòng</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusIndicator
                          tone={resident.status === 'archived' ? 'neutral' : 'occupied'}
                          label={resident.status === 'archived' ? 'Đã lưu trữ' : 'Đang hoạt động'}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {resident.status === 'archived' ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Thao tác với ${resident.displayName}`}
                            >
                              <MoreHorizontal />
                            </Button>
                            <DropdownMenu aria-label={`Thao tác với ${resident.displayName}`}>
                              <DropdownMenuItem
                                id="edit"
                                onAction={() => openEdit(resident)}
                                textValue="Sửa thông tin"
                              >
                                <Pencil className="size-4" />
                                Sửa thông tin
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                id="archive"
                                onAction={() => void archive(resident)}
                                textValue="Lưu trữ hồ sơ"
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="size-4" />
                                Lưu trữ hồ sơ
                              </DropdownMenuItem>
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="border-t border-border py-3">
                  <TablePagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={totalItems}
                    startIndex={startIndex}
                    endIndex={endIndex}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
        className="max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>
            {modal === 'create' ? 'Thêm cư dân' : 'Sửa thông tin cư dân'}
          </DialogTitle>
          <DialogDescription>
            {modal === 'create'
              ? 'Tạo hồ sơ và tài khoản cư dân cho tổ chức đang quản lý.'
              : 'Thông tin CCCD/CMND đã mã hóa không hiển thị và không thay đổi tại đây.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="resident-display-name">Họ và tên</FieldLabel>
            <Input
              id="resident-display-name"
              required
              minLength={2}
              maxLength={120}
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              placeholder="Nguyễn Văn An"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resident-email">Email đăng nhập</FieldLabel>
            <Input
              id="resident-email"
              required
              type="email"
              maxLength={254}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="an@email.com"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resident-phone">Số điện thoại</FieldLabel>
            <Input
              id="resident-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="0901234567"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="resident-password">
              {modal === 'create' ? 'Mật khẩu khởi tạo' : 'Mật khẩu mới'}
            </FieldLabel>
            <Input
              id="resident-password"
              required={modal === 'create'}
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={modal === 'edit' ? 'Để trống nếu không đổi' : 'Tối thiểu 12 ký tự'}
            />
            {modal === 'edit' && (
              <FieldDescription>Bỏ trống để giữ nguyên mật khẩu hiện tại.</FieldDescription>
            )}
          </Field>
          {modal === 'create' && (
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="resident-national-id">CCCD/CMND</FieldLabel>
              <Input
                id="resident-national-id"
                required
                minLength={9}
                maxLength={15}
                value={form.nationalId}
                onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                placeholder="Nhập 9–12 chữ số"
              />
              <FieldDescription>
                Mã định danh được mã hóa trước khi lưu. Sau khi tạo, cư dân đăng nhập tại{' '}
                <Link className="underline" href={`${AUTH_ORIGIN}/dang-nhap?portal=resident`}>
                  trang đăng nhập cư dân
                </Link>{' '}
                bằng email và mật khẩu này.
              </FieldDescription>
            </Field>
          )}
          {error && (
            <Alert variant="destructive" className="sm:col-span-2">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setModal(null)}>
              Hủy
            </Button>
            <Button type="submit" isDisabled={saving}>
              {saving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Đang lưu…
                </>
              ) : (
                'Lưu cư dân'
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
