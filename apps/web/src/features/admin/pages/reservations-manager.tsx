'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { StatusIndicator } from '@/features/admin/components/status-indicator';

type Hold = {
  id: string;
  roomId: string;
  roomCode: string;
  fullName: string;
  phone: string;
  amountVnd: string;
  receivedAt: string;
  expiresAt: string;
  status: 'active' | 'converted' | 'cancelled' | 'expired';
  contractId: string | null;
  refundVnd?: string | null;
  cancellationNote?: string | null;
};

type Resident = {
  id: string;
  displayName: string;
  phone: string | null;
  status: string;
};

const API = '/api/v1';
const money = (v: string) =>
  `${new Intl.NumberFormat('vi-VN').format(Number(v))} đ`;
const date = (v: string) =>
  new Intl.DateTimeFormat('vi-VN').format(new Date(v));
const dateInput = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

const statusMeta: Record<
  Hold['status'],
  { label: string; tone: 'reserved' | 'occupied' | 'neutral' | 'overdue' }
> = {
  active: { label: 'Đang giữ chỗ', tone: 'reserved' },
  converted: { label: 'Đã tạo hợp đồng', tone: 'occupied' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  expired: { label: 'Hết hạn', tone: 'overdue' },
};

export function ReservationsManager() {
  const [rows, setRows] = useState<Hold[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Hold | null>(null);
  const [residentId, setResidentId] = useState('');
  const [residentMode, setResidentMode] = useState<'existing' | 'new'>(
    'existing',
  );
  const [newResident, setNewResident] = useState({
    email: '',
    password: '',
    nationalId: '',
  });
  const [startsOn, setStartsOn] = useState(dateInput(new Date()));
  const [endsOn, setEndsOn] = useState(
    dateInput(new Date(Date.now() + 365 * 86400000)),
  );

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    let tenantId = localStorage.getItem('hkdn_tenant_id') ?? '';
    const m = await fetch(`${API}/me/tenant-memberships`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const mr = await m.json().catch(() => null);
    if (!m.ok) throw new Error(mr?.detail || 'Vui lòng đăng nhập lại.');
    const active = (mr?.data ?? []).filter(
      (x: { tenantId: string; status: string }) => x.status === 'active',
    );
    if (
      !tenantId ||
      !active.some((x: { tenantId: string }) => x.tenantId === tenantId)
    ) {
      if (active.length !== 1) {
        throw new Error('Không xác định được tổ chức đang quản lý.');
      }
      tenantId = active[0].tenantId;
      localStorage.setItem('hkdn_tenant_id', tenantId);
    }
    const r = await fetch(`${API}${path}`, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': tenantId,
        ...init.headers,
      },
    });
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) throw new Error(data?.detail || 'Không thể hoàn tất yêu cầu.');
    return data;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await request('/me/reservations');
      setRows(r?.data ?? []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không tải được phiếu giữ chỗ.',
      );
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openConvert(row: Hold) {
    setSelected(row);
    setError('');
    setResidentId('');
    setResidentMode('existing');
    setNewResident({ email: '', password: '', nationalId: '' });
    setStartsOn(dateInput(new Date()));
    setEndsOn(dateInput(new Date(Date.now() + 365 * 86400000)));
    try {
      const r = await request('/me/residents');
      setResidents(
        (r?.data ?? []).filter((x: Resident) => x.status === 'active'),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không tải được danh sách cư dân.',
      );
    }
  }

  async function cancel(row: Hold) {
    const amount = window.prompt(
      'Tiền cọc hoàn thực tế (đ), nhập 0 nếu không hoàn:',
      row.amountVnd,
    );
    if (amount === null) return;
    const refundVnd = Number(amount);
    if (
      !amount.trim() ||
      !Number.isSafeInteger(refundVnd) ||
      refundVnd < 0 ||
      refundVnd > Number(row.amountVnd)
    ) {
      setError('Số tiền hoàn không hợp lệ.');
      return;
    }
    const note = window.prompt('Lý do hủy và xử lý cọc:');
    if (!note || note.trim().length < 5) return;
    const evidenceCode = window.prompt('Mã chứng từ hoàn cọc hoặc xác nhận:');
    if (!evidenceCode || evidenceCode.trim().length < 2) return;
    if (
      !window.confirm(
        `Xác nhận đã xử lý cọc và hủy phiếu phòng ${row.roomCode}?`,
      )
    ) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      await request(`/me/reservations/${row.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ refundVnd, note, evidenceCode }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không hủy được phiếu.');
    } finally {
      setSaving(false);
    }
  }

  async function convert(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      await request(`/me/reservations/${selected.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          ...(residentMode === 'new' ? { newResident } : { residentId }),
          startsOn,
          endsOn,
        }),
      });
      setSelected(null);
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không chuyển được thành hợp đồng.',
      );
    } finally {
      setSaving(false);
    }
  }

  const matches = selected
    ? residents.filter((r) => r.phone === selected.phone)
    : [];

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Cọc &amp; giữ chỗ
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi tiền cọc, người đặt và hạn giữ phòng 3 ngày.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void load()}
        >
          <RefreshCw className="h-3.5 w-3.5" data-icon="inline-start" />
          Tải lại
        </Button>
      </header>

      {error && !selected && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Phiếu đặt cọc
            </h2>
            <Badge variant="secondary" className="tabular-nums">
              {rows.length}
            </Badge>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-muted-foreground">
            Chưa có phiếu đặt cọc nào.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Phòng</TableHead>
                  <TableHead>Người đặt cọc</TableHead>
                  <TableHead>Tiền cọc</TableHead>
                  <TableHead>Ngày nhận</TableHead>
                  <TableHead>Hạn giữ phòng</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const meta = statusMeta[r.status];
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium text-foreground">
                        {r.roomCode}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground">
                          {r.fullName}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {r.phone}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {money(r.amountVnd)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {date(r.receivedAt)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {date(r.expiresAt)}
                      </TableCell>
                      <TableCell>
                        <StatusIndicator label={meta.label} tone={meta.tone} />
                        {r.refundVnd != null && (
                          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                            Đã hoàn: {money(r.refundVnd)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {r.status === 'expired' && (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              isDisabled={saving}
                              onClick={() => void cancel(r)}
                            >
                              Xử lý cọc
                            </Button>
                          )}
                          {r.status === 'active' && (
                            <>
                              <Button
                                type="button"
                                size="xs"
                                isDisabled={saving}
                                onClick={() => void openConvert(r)}
                              >
                                Chuyển thành hợp đồng
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="border-rose-200 text-rose-700 hover:bg-rose-50"
                                isDisabled={saving}
                                onClick={() => void cancel(r)}
                              >
                                Hủy giữ chỗ
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setSelected(null);
        }}
        className="max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>
            Chuyển thành hợp đồng · {selected?.roomCode}
          </DialogTitle>
          <DialogDescription>
            {selected
              ? `Phiếu của ${selected.fullName} · ${selected.phone} · Cọc chuyển sang hợp đồng: ${money(selected.amountVnd)}`
              : ''}
          </DialogDescription>
        </DialogHeader>

        {selected && (
          <form onSubmit={convert} className="grid gap-4">
            <div className="flex border-b border-border">
              <button
                type="button"
                onClick={() => setResidentMode('existing')}
                className={`px-3 py-2 text-sm ${
                  residentMode === 'existing'
                    ? 'border-b-2 border-primary font-medium text-primary'
                    : 'text-muted-foreground'
                }`}
              >
                Chọn cư dân
              </button>
              <button
                type="button"
                onClick={() => setResidentMode('new')}
                className={`px-3 py-2 text-sm ${
                  residentMode === 'new'
                    ? 'border-b-2 border-primary font-medium text-primary'
                    : 'text-muted-foreground'
                }`}
              >
                Tạo tài khoản mới
              </button>
            </div>

            {residentMode === 'existing' ? (
              <>
                <label className="text-sm text-foreground">
                  Cư dân có tài khoản
                  <select
                    required
                    value={residentId}
                    onChange={(e) => setResidentId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Chọn cư dân cùng số điện thoại</option>
                    {matches.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.displayName} · {r.phone}
                      </option>
                    ))}
                  </select>
                </label>
                {matches.length === 0 && (
                  <p className="text-xs text-amber-800">
                    Chưa có cư dân có số điện thoại khớp phiếu.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-foreground">
                  Tạo tài khoản cho {selected.fullName} · {selected.phone}
                </p>
                <label className="space-y-1 text-sm text-foreground">
                  <span>Email</span>
                  <Input
                    required
                    type="email"
                    value={newResident.email}
                    onChange={(e) =>
                      setNewResident((v) => ({ ...v, email: e.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm text-foreground">
                  <span>Mật khẩu</span>
                  <Input
                    required
                    type="password"
                    minLength={8}
                    value={newResident.password}
                    onChange={(e) =>
                      setNewResident((v) => ({
                        ...v,
                        password: e.target.value,
                      }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm text-foreground">
                  <span>Số CCCD/CMND</span>
                  <Input
                    required
                    value={newResident.nationalId}
                    onChange={(e) =>
                      setNewResident((v) => ({
                        ...v,
                        nationalId: e.target.value,
                      }))
                    }
                  />
                </label>
              </>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm text-foreground">
                <span>Ngày bắt đầu</span>
                <Input
                  required
                  type="date"
                  value={startsOn}
                  onChange={(e) => setStartsOn(e.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm text-foreground">
                <span>Ngày kết thúc</span>
                <Input
                  required
                  type="date"
                  min={startsOn}
                  value={endsOn}
                  onChange={(e) => setEndsOn(e.target.value)}
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="text-sm text-rose-700">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
              >
                Đóng
              </Button>
              <Button
                type="submit"
                isDisabled={
                  saving ||
                  (residentMode === 'existing' && matches.length === 0)
                }
              >
                {saving ? 'Đang tạo…' : 'Tạo hợp đồng'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
