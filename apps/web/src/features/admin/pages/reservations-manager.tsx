'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ActionDialog } from '@/components/ui/action-dialog';
import { useActionConfirmation } from '@/components/ui/action-confirmation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { EvidencePreviewDialog, type PreviewEvidenceItem } from '@/features/admin/components/evidence-preview-dialog';
import { refreshFileUrlApi } from '@/lib/files-api';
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
  evidenceFileId?: string | null;
  evidenceFileName?: string | null;
  depositServices?: DepositServiceId[];
};

type ReservationRoom = {
  id: string;
  code: string;
  floor: number;
  roomType: string | null;
  areaSqm: string | null;
  capacity: number;
  occupants: number;
  rentAmountVnd: string;
  operationalStatus: string;
  isExpiringSoon?: boolean;
  isContractOverdue?: boolean;
  hasUpcomingContract?: boolean;
};

function roomStatusLabel(room: ReservationRoom) {
  if (room.operationalStatus === 'unconfigured') return 'Hãy nhập thông tin phòng';
  if (room.operationalStatus === 'maintenance') return 'Đang bảo trì';
  if (room.occupants > 0) return room.isContractOverdue || room.isExpiringSoon ? 'Sắp hết hạn' : 'Đang cho thuê';
  if (room.operationalStatus === 'reserved' || room.hasUpcomingContract) return 'Đã đặt cọc';
  return 'Phòng trống';
}

type Resident = {
  id: string;
  displayName: string;
  phone: string | null;
  status: string;
};

const API = '/api/v1';
const depositServiceOptions = [
  { id: 'parking', label: 'Tiền giữ xe', amount: 100000 },
  { id: 'trash', label: 'Tiền rác', amount: 50000 },
  { id: 'wifi', label: 'Tiền WiFi', amount: 100000 },
] as const;
type DepositServiceId = (typeof depositServiceOptions)[number]['id'];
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
  const confirmAction = useActionConfirmation();
  const [refundHold, setRefundHold] = useState<Hold | null>(null);
  const [refundError, setRefundError] = useState('');
  const [rows, setRows] = useState<Hold[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Hold | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<ReservationRoom | null>(null);
  const depositServices = selected?.depositServices ?? [];
  const depositServicesTotal = depositServiceOptions.reduce(
    (sum, service) => sum + (depositServices.includes(service.id) ? service.amount : 0),
    0,
  );
  const [conversionEvidenceUrl, setConversionEvidenceUrl] = useState<string | null>(null);
  const [evidencePreview, setEvidencePreview] = useState<PreviewEvidenceItem | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState<string | null>(null);
  const [residentId, setResidentId] = useState('');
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

  async function openEvidence(row: Hold) {
    if (!row.evidenceFileId) return;
    setEvidenceLoading(row.id); setError('');
    try {
      const result = await refreshFileUrlApi(row.evidenceFileId);
      setEvidencePreview({ code: row.roomCode, title: 'Minh chứng thanh toán', subtitle: row.evidenceFileName ?? undefined, previewUrl: new URL(result.url, window.location.origin).href, mediaKind: 'image' });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không mở được ảnh minh chứng.'); }
    finally { setEvidenceLoading(null); }
  }

  async function openConvert(row: Hold) {
    if (saving || checkingId || row.status !== 'active') return;
    setCheckingId(row.id);
    setError('');
    try {
      const r = await request('/me/residents');
      const matches: Resident[] = (r?.data ?? []).filter(
        (x: Resident) => x.status === 'active' && x.phone === row.phone,
      );
      if (matches.length === 0) {
        toast.add({
          type: 'warning',
          title: 'Vui lòng tạo tài khoản cư dân trước.',
          description: 'Tạo tài khoản tại mục Cư dân với số điện thoại trùng phiếu đặt cọc.',
        });
        return;
      }
      const roomsResponse = await request('/me/rooms');
      const room = (roomsResponse?.data ?? []).find(
        (item: ReservationRoom) => item.id === row.roomId,
      ) as ReservationRoom | undefined;
      if (!room) throw new Error('Không tìm thấy thông tin phòng của phiếu đặt cọc.');
      let proofUrl: string | null = null;
      if (row.evidenceFileId) {
        try {
          const result = await refreshFileUrlApi(row.evidenceFileId);
          const url = new URL(result.url, window.location.origin);
          if (url.protocol === 'https:' || url.protocol === 'http:') proofUrl = url.href;
        } catch {
          // The contract can still be created if the saved evidence cannot be loaded.
        }
      }
      setSelectedRoom(room);
      setConversionEvidenceUrl(proofUrl);
      setResidents(matches);
      setResidentId(matches.length === 1 ? (matches[0]?.id ?? '') : '');
      setStartsOn(dateInput(new Date()));
      setEndsOn(dateInput(new Date(Date.now() + 365 * 86400000)));
      setSelected(row);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không tải được thông tin chuyển hợp đồng.',
      );
    } finally {
      setCheckingId(null);
    }
  }

  async function cancelWithoutRefund(row: Hold) {
    if (saving || checkingId || row.status !== 'active') return;
    if (!(await confirmAction({
      title: 'Hủy giữ chỗ',
      description: 'Hủy giữ chỗ phòng ' + row.roomCode + ' và giữ lại tiền cọc?',
      confirmLabel: 'Hủy giữ chỗ',
    }))) return;
    setSaving(true);
    setError('');
    try {
      await request('/me/reservations/' + row.id + '/cancel', {
        method: 'POST',
        body: JSON.stringify({
          refundVnd: 0,
          note: 'Hủy giữ chỗ, không hoàn tiền cọc.',
          evidenceCode: 'CANCEL-' + row.id,
        }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không hủy được phiếu.');
    } finally {
      setSaving(false);
    }
  }

  async function submitRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!refundHold || saving || checkingId) return;
    const data = new FormData(event.currentTarget);
    const amount = String(data.get('refundVnd') ?? '').trim();
    const refundVnd = Number(amount);
    const note = String(data.get('note') ?? '').trim();
    const evidenceCode = String(data.get('evidenceCode') ?? '').trim();

    if (!amount || !Number.isSafeInteger(refundVnd) || refundVnd < 0 || refundVnd > Number(refundHold.amountVnd)) {
      setRefundError('Số tiền hoàn phải từ 0 đ đến số tiền cọc.');
      return;
    }
    if (note.length < 5 || evidenceCode.length < 2) {
      setRefundError('Nhập lý do ít nhất 5 ký tự và mã chứng từ ít nhất 2 ký tự.');
      return;
    }
    setSaving(true);
    setRefundError('');
    setError('');
    try {
      await request('/me/reservations/' + refundHold.id + '/cancel', {
        method: 'POST',
        body: JSON.stringify({ refundVnd, note, evidenceCode }),
      });
      setRefundHold(null);
      toast.add({ type: 'success', title: 'Đã xử lý tiền cọc.' });
      await load();
    } catch (e) {
      setRefundError(e instanceof Error ? e.message : 'Không xử lý được tiền cọc.');
    } finally {
      setSaving(false);
    }
  }

  async function convert(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected || !residentId || saving) return;
    setSaving(true);
    setError('');
    try {
      await request(`/me/reservations/${selected.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          residentId,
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

  return (
    <div className="w-full space-y-5">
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
            <Table className="[&_td]:px-3 [&_th]:px-3">
              <TableHeader>
                <TableRow>
                  <TableHead>Phòng</TableHead>
                  <TableHead>Người đặt cọc</TableHead>
                  <TableHead>Tiền cọc</TableHead>
                  <TableHead>Ngày nhận</TableHead>
                  <TableHead>Hạn giữ phòng</TableHead>
                  <TableHead>Trạng thái</TableHead>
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
                        {r.evidenceFileId && (
                          <div className="mt-1">
                            <Button type="button" variant="ghost" size="xs" isDisabled={evidenceLoading !== null} onClick={() => void openEvidence(r)}>
                              {evidenceLoading === r.id ? 'Đang tải…' : 'Xem minh chứng'}
                            </Button>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {date(r.receivedAt)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {date(r.expiresAt)}
                      </TableCell>
                      <TableCell>
                        <StatusIndicator label={meta.label} tone={meta.tone} />
                        {r.refundVnd != null && Number(r.refundVnd) > 0 && (
                          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                            Đã hoàn: {money(r.refundVnd)}
                          </div>
                        )}
                        {(r.status === 'active' || r.status === 'expired') && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {r.status === 'expired' && (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              isDisabled={saving || checkingId !== null}
                              onClick={() => { setRefundError(''); setRefundHold(r); }}
                            >
                              Xử lý cọc
                            </Button>
                          )}
                          {r.status === 'active' && (
                            <>
                              <Button
                                type="button"
                                size="xs"
                                isDisabled={saving || checkingId !== null}
                                onClick={() => void openConvert(r)}
                              >
                                {checkingId === r.id && <Spinner data-icon="inline-start" />}
                                Chuyển thành hợp đồng
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="border-rose-200 text-rose-700 hover:bg-rose-50"
                                isDisabled={saving || checkingId !== null}
                                onClick={() => void cancelWithoutRefund(r)}
                                aria-label="Hủy giữ chỗ và không hoàn tiền cọc"
                              >
                                Hủy giữ chỗ
                              </Button>
                            </>
                          )}
                        </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {refundHold && (
        <ActionDialog
          title={'Xử lý cọc phòng ' + refundHold.roomCode}
          description="Nhập số tiền đã hoàn thực tế, hoặc nhập 0 nếu không hoàn cọc."
          confirmLabel="Xác nhận xử lý cọc"
          busy={saving}
          onCancel={() => setRefundHold(null)}
          onConfirm={event => void submitRefund(event)}
        >
          <label className="grid gap-1.5 text-sm">
            Tiền cọc đã hoàn (đ)
            <Input name="refundVnd" type="number" min="0" max={refundHold.amountVnd} step="1"
              defaultValue={refundHold.amountVnd} required disabled={saving} />
          </label>
          <label className="grid gap-1.5 text-sm">
            Lý do hủy và xử lý cọc
            <Input name="note" minLength={5} maxLength={500} required disabled={saving} />
          </label>
          <label className="grid gap-1.5 text-sm">
            Mã chứng từ hoàn cọc hoặc xác nhận
            <Input name="evidenceCode" minLength={2} maxLength={64} required disabled={saving} />
          </label>
          {refundError && <p role="alert" className="text-sm text-destructive">{refundError}</p>}
        </ActionDialog>
      )}

      <EvidencePreviewDialog item={evidencePreview} onOpenChange={(open) => { if (!open) setEvidencePreview(null); }} />

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setSelected(null);
        }}
        className="max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>
            Chuyển thành hợp đồng · {selected?.roomCode}
          </DialogTitle>
        </DialogHeader>

        {selected && selectedRoom && (
          <form onSubmit={convert} className="grid gap-4">
            <section aria-label="Thông tin phòng" className="rounded-lg border border-border bg-card p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">Thông tin phòng</h3>
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {[
                  ['Mã phòng', selectedRoom.code],
                  ['Tầng', selectedRoom.floor],
                  ['Loại phòng', selectedRoom.roomType || '—'],
                  ['Diện tích', selectedRoom.areaSqm === null ? '—' : new Intl.NumberFormat('vi-VN').format(Number(selectedRoom.areaSqm)) + ' m²'],
                  ['Sức chứa', selectedRoom.capacity + ' người'],
                  ['Số người đang ở', selectedRoom.occupants + ' người'],
                  ['Tiền thuê/tháng', money(selectedRoom.rentAmountVnd)],
                  ['Tình trạng', roomStatusLabel(selectedRoom)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-right font-medium text-foreground tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <fieldset disabled aria-label="Dịch vụ" className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-4">
              {depositServiceOptions.map(service => (
                <label key={service.id} className="flex min-w-0 flex-col gap-1 text-sm text-foreground">
                  <span className="flex items-center gap-2 font-medium">
                    <span>{service.label}</span>
                    <input
                      type="checkbox"
                      checked={depositServices.includes(service.id)}
                      className="size-4 shrink-0 accent-primary"
                    />
                  </span>
                  <span className="tabular-nums text-muted-foreground">{money(String(service.amount))}</span>
                </label>
              ))}
              <div className="flex flex-col gap-1 border-l border-border pl-3 text-sm text-foreground">
                <span className="font-medium">Phí dịch vụ/tháng</span>
                <output aria-live="polite" className="font-semibold tabular-nums text-primary">{money(String(depositServicesTotal))}</output>
              </div>
            </fieldset>
            
            <p className="rounded border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-slate-800">
              Tiền cọc phòng: <strong className="font-semibold">{money(selected.amountVnd)}</strong>
            </p>
            <section className="space-y-2" aria-label="Minh chứng thanh toán">
              <h3 className="text-sm font-medium text-foreground">Minh chứng thanh toán</h3>
              {conversionEvidenceUrl ? (
                <a href={conversionEvidenceUrl} target="_blank" rel="noreferrer" className="block rounded-lg border border-border bg-muted/30 p-2" aria-label="Xem ảnh minh chứng đầy đủ">
                  <img
                    src={conversionEvidenceUrl}
                    alt={selected.evidenceFileName || 'Minh chứng thanh toán tiền cọc'}
                    className="mx-auto max-h-44 max-w-full rounded object-contain"
                    onError={() => setConversionEvidenceUrl(null)}
                  />
                </a>
              ) : (
                <p className="rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                  {selected.evidenceFileId ? 'Không tải được ảnh minh chứng đã lưu.' : 'Chưa có ảnh minh chứng.'}
                </p>
              )}
            </section>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm text-foreground">
                <span>Họ và tên</span>
                <Input value={selected.fullName} readOnly />
              </label>
              <label className="space-y-1 text-sm text-foreground">
                <span>Số điện thoại</span>
                <Input value={selected.phone} readOnly />
              </label>
            </div>
            <label className="text-sm text-foreground">
              Cư dân có tài khoản
              <select
                required
                value={residentId}
                onChange={(e) => setResidentId(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Chọn cư dân cùng số điện thoại</option>
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.displayName} · {r.phone}
                  </option>
                ))}
              </select>
            </label>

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
                isDisabled={saving || !residentId}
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
