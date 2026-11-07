'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, CalendarDays, Plus, Search, UserRoundPlus, X } from 'lucide-react';

type RoomStatus = 'occupied' | 'vacant' | 'expiring' | 'maintenance' | 'inactive';
type Room = {
  id: string;
  code: string;
  displayName: string;
  floor: number;
  roomType: string | null;
  areaSqm: string | null;
  capacity: number;
  operationalStatus: string;
  createdAt: string;
  tenantName: string | null;
  contractId: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  rentAmountVnd: string | null;
  status: RoomStatus;
};
type TenantMembership = { tenantId: string; status: string };
type ResidentOption = { id: string; displayName: string; email: string | null; status: string; roomCode: string | null };

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
const statusLabels: Record<RoomStatus, string> = {
  occupied: 'Đang ở', vacant: 'Trống', expiring: 'Sắp hết hạn',
  maintenance: 'Bảo trì', inactive: 'Ngừng hoạt động',
};
const statusStyles: Record<RoomStatus, string> = {
  occupied: 'bg-emerald-500', vacant: 'bg-slate-400', expiring: 'bg-amber-500',
  maintenance: 'bg-rose-500', inactive: 'bg-slate-300',
};

function localDateValue(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function dateLabel(value: string | null) {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat('vi-VN').format(date);
}

function daysUntil(value: string | null) {
  if (!value) return null;
  const end = new Date(`${value.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / 86400000);
}

function moneyLabel(value: string | null) {
  if (value === null) return '—';
  return `${new Intl.NumberFormat('vi-VN').format(Number(value))} đ`;
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RoomStatus>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [addRenterOpen, setAddRenterOpen] = useState(false);
  const [residentOptions, setResidentOptions] = useState<ResidentOption[]>([]);
  const [assignmentMode, setAssignmentMode] = useState<'new' | 'existing'>('new');
  const [residentId, setResidentId] = useState('');
  const [roomForm, setRoomForm] = useState({ code: '', floor: '1', roomType: 'Căn hộ', areaSqm: '', capacity: '1' });
  const [renterForm, setRenterForm] = useState({
    displayName: '', email: '', phone: '', password: '', nationalId: '',
    startsOn: localDateValue(), endsOn: localDateValue(new Date(new Date().setFullYear(new Date().getFullYear() + 1))),
    rentAmountVnd: '', requiredDepositVnd: '',
  });

  const resolveTenantId = useCallback(async () => {
    const savedId = localStorage.getItem('hkdn_tenant_id');
    const response = await fetch(`${API}/me/tenant-memberships`, { credentials: 'include', cache: 'no-store' });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Vui lòng đăng nhập lại.');
    const active = (result?.data ?? []).filter((item: TenantMembership) => item.status === 'active');
    if (savedId && active.some((item: TenantMembership) => item.tenantId === savedId)) return savedId;
    if (active.length !== 1) throw new Error('Không xác định được tổ chức đang quản lý. Hãy chọn tổ chức trước.');
    localStorage.setItem('hkdn_tenant_id', active[0].tenantId);
    return active[0].tenantId as string;
  }, []);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const tenantId = await resolveTenantId();
    const response = await fetch(`${API}${path}`, {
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
    if (!response.ok) {
      const detail = result?.detail || 'Không thể hoàn tất yêu cầu.';
      const requestId = typeof result?.requestId === 'string' ? ` (Mã yêu cầu: ${result.requestId})` : '';
      throw new Error(`${detail}${requestId}`);
    }
    return result;
  }, [resolveTenantId]);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await request('/me/rooms');
      setRooms(result?.data ?? []);
      setSelectedId((current) => result?.data?.some((room: Room) => room.id === current) ? current : '');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được danh sách phòng.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadRooms(); }, [loadRooms]);

  const filteredRooms = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');
    return rooms.filter((room) => {
      const matchesStatus = statusFilter === 'all' || room.status === statusFilter;
      const matchesQuery = !normalizedQuery
        || room.code.toLocaleLowerCase('vi').includes(normalizedQuery)
        || (room.tenantName ?? '').toLocaleLowerCase('vi').includes(normalizedQuery);
      return matchesStatus && matchesQuery;
    });
  }, [query, rooms, statusFilter]);

  const floors = useMemo(
    () => [...new Set(filteredRooms.map((room) => room.floor))].sort((a, b) => b - a),
    [filteredRooms],
  );
  const selectedRoom = rooms.find((room) => room.id === selectedId) ?? null;

  async function submitRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setNotice(''); setSaving(true);
    try {
      const result = await request('/me/rooms', {
        method: 'POST',
        body: JSON.stringify({
          code: roomForm.code,
          floor: Number(roomForm.floor),
          roomType: roomForm.roomType,
          areaSqm: roomForm.areaSqm ? Number(roomForm.areaSqm) : undefined,
          capacity: Number(roomForm.capacity),
        }),
      });
      await loadRooms();
      setSelectedId(result.data.id);
      setRoomForm({ code: '', floor: '1', roomType: 'Căn hộ', areaSqm: '', capacity: '1' });
      setAddRoomOpen(false);
      setNotice('Đã tạo phòng.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được phòng.');
    } finally {
      setSaving(false);
    }
  }

  async function submitRenter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRoom) return;
    setError(''); setNotice(''); setSaving(true);
    try {
      await request(`/me/rooms/${selectedRoom.id}/${assignmentMode === 'existing' ? 'residents' : 'renters'}`, {
        method: 'POST',
        body: JSON.stringify(assignmentMode === 'existing' ? {
          residentId, startsOn: renterForm.startsOn, endsOn: renterForm.endsOn,
          rentAmountVnd: Number(renterForm.rentAmountVnd), requiredDepositVnd: Number(renterForm.requiredDepositVnd),
        } : { ...renterForm, rentAmountVnd: Number(renterForm.rentAmountVnd), requiredDepositVnd: Number(renterForm.requiredDepositVnd) }),
      });
      await loadRooms();
      setAddRenterOpen(false);
      setRenterForm({
        displayName: '', email: '', phone: '', password: '', nationalId: '',
        startsOn: localDateValue(), endsOn: localDateValue(new Date(new Date().setFullYear(new Date().getFullYear() + 1))),
        rentAmountVnd: '', requiredDepositVnd: '',
      });
      setNotice(assignmentMode === 'existing' ? 'Đã gán cư dân vào phòng và tạo hợp đồng.' : 'Đã tạo tài khoản cư dân và hợp đồng cho phòng.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thêm được người thuê.');
    } finally {
      setSaving(false);
    }
  }

  function updateRoomForm(field: keyof typeof roomForm, value: string) {
    setRoomForm(current => ({ ...current, [field]: value }));
  }
  function updateRenterForm(field: keyof typeof renterForm, value: string) {
    setRenterForm(current => ({ ...current, [field]: value }));
  }

  async function openAddRenter() {
    setError(''); setNotice(''); setAssignmentMode('new'); setResidentId('');
    setAddRenterOpen(true);
    try {
      const result = await request('/me/residents');
      setResidentOptions((result?.data ?? []).filter((resident: ResidentOption) => resident.status === 'active' && !resident.roomCode));
    } catch (cause) {
      setResidentOptions([]);
      setError(cause instanceof Error ? cause.message : 'Không tải được danh sách cư dân.');
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-charcoal">Phòng</h1>
          <p className="mt-1 text-sm text-muted">Theo dõi tình trạng phòng, người thuê và thời hạn hợp đồng.</p>
        </div>
        <button type="button" onClick={() => { setError(''); setAddRoomOpen(true); }} className="inline-flex h-10 items-center justify-center gap-2 bg-navy px-4 text-sm font-medium text-white hover:bg-navy-light">
          <Plus className="h-4 w-4" aria-hidden="true" /> Thêm phòng
        </button>
      </header>

      <section aria-label="Tìm kiếm và lọc phòng" className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-center">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm số phòng hoặc người thuê" className="h-10 w-full border border-border bg-white pl-9 pr-3 text-sm text-charcoal outline-none placeholder:text-muted focus:border-navy" />
        </label>
        <label className="sr-only" htmlFor="room-status">Lọc tình trạng</label>
        <select id="room-status" value={statusFilter} onChange={event => setStatusFilter(event.target.value as 'all' | RoomStatus)} className="h-10 border border-border bg-white px-3 text-sm text-charcoal outline-none focus:border-navy">
          <option value="all">Tất cả tình trạng</option>
          <option value="occupied">Đang ở</option>
          <option value="vacant">Trống</option>
          <option value="expiring">Sắp hết hạn</option>
          <option value="maintenance">Bảo trì</option>
          <option value="inactive">Ngừng hoạt động</option>
        </select>
        <span className="text-xs text-muted">{loading ? 'Đang tải…' : `${filteredRooms.length}/${rooms.length} phòng`}</span>
      </section>

      {(error || notice) && <p role={error ? 'alert' : 'status'} className={`border px-4 py-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error || notice}</p>}

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          {loading ? (
            <div className="border border-border bg-white px-5 py-12 text-center text-sm text-muted">Đang tải danh sách phòng…</div>
          ) : error && rooms.length === 0 ? null : floors.length === 0 ? (
            <div className="border border-border bg-white px-5 py-12 text-center">
              <p className="text-sm font-medium text-charcoal">{rooms.length ? 'Không tìm thấy phòng phù hợp' : 'Chưa có phòng nào'}</p>
              <p className="mt-1 text-xs text-muted">{rooms.length ? 'Thử đổi từ khóa hoặc tình trạng lọc.' : 'Nhấn “Thêm phòng” để tạo phòng đầu tiên của nhà/tòa nhà.'}</p>
            </div>
          ) : floors.map(floor => {
            const floorRooms = filteredRooms.filter(room => room.floor === floor).sort((a, b) => a.code.localeCompare(b.code, 'vi'));
            return (
              <section key={floor} className="border border-border bg-white">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <h2 className="text-sm font-semibold text-charcoal">Tầng {floor}</h2>
                  <span className="text-xs text-muted">{floorRooms.length} phòng</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-paper text-xs text-muted">
                      <tr>
                        <th className="px-4 py-3 font-medium">Phòng</th>
                        <th className="px-4 py-3 font-medium">Tình trạng</th>
                        <th className="px-4 py-3 font-medium">Người thuê</th>
                        <th className="px-4 py-3 font-medium">Ngày đăng ký</th>
                        <th className="px-4 py-3 text-right font-medium">Ngày hết hạn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {floorRooms.map(room => (
                        <tr key={room.id} onClick={() => setSelectedId(room.id)} aria-selected={room.id === selectedId} className={`cursor-pointer transition-colors hover:bg-paper ${room.id === selectedId ? 'bg-[#EEF3F7]' : ''}`}>
                          <td className="px-4 py-3 font-medium text-charcoal">{room.code}</td>
                          <td className="px-4 py-3"><span className="inline-flex items-center gap-2 text-xs text-charcoal"><span className={`h-2 w-2 rounded-full ${statusStyles[room.status]}`} />{statusLabels[room.status]}</span></td>
                          <td className="px-4 py-3 text-charcoal">{room.tenantName ?? '—'}</td>
                          <td className="px-4 py-3 text-xs text-muted">{dateLabel(room.registeredAt)}</td>
                          <td className="px-4 py-3 text-right text-xs text-muted">{dateLabel(room.expiresAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>

        <aside aria-label="Chi tiết phòng đang chọn" className="border border-border bg-white xl:sticky xl:top-5">
          {selectedRoom ? (
            <>
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-charcoal">{selectedRoom.code}</h2>
                  <p className="mt-1 text-xs text-muted">{selectedRoom.roomType || 'Phòng'} · Tầng {selectedRoom.floor}</p>
                </div>
                <button type="button" onClick={() => setSelectedId('')} aria-label="Đóng thông tin phòng" className="p-1 text-muted hover:bg-paper hover:text-charcoal"><X className="h-4 w-4" /></button>
              </div>
              <dl className="divide-y divide-border px-5 text-sm">
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Tình trạng</dt><dd className="inline-flex items-center gap-2 font-medium text-charcoal"><span className={`h-2 w-2 rounded-full ${statusStyles[selectedRoom.status]}`} />{statusLabels[selectedRoom.status]}</dd></div>
                {selectedRoom.status !== 'vacant' && <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Người thuê</dt><dd className="text-right font-medium text-charcoal">{selectedRoom.tenantName ?? '—'}</dd></div>}
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Ngày đăng ký</dt><dd className="text-right text-charcoal">{dateLabel(selectedRoom.registeredAt)}</dd></div>
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Ngày hết hạn</dt><dd className="text-right text-charcoal">{dateLabel(selectedRoom.expiresAt)}</dd></div>
                {selectedRoom.status === 'occupied' || selectedRoom.status === 'expiring' ? (
                  <>
                    {daysUntil(selectedRoom.expiresAt) !== null && <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Thời hạn còn lại</dt><dd className="text-right text-charcoal">{daysUntil(selectedRoom.expiresAt)! >= 0 ? `Còn ${daysUntil(selectedRoom.expiresAt)} ngày` : `Đã quá hạn ${Math.abs(daysUntil(selectedRoom.expiresAt)!)} ngày`}</dd></div>}
                    <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Tiền thuê</dt><dd className="text-right font-medium text-charcoal">{moneyLabel(selectedRoom.rentAmountVnd)}</dd></div>
                  </>
                ) : null}
              </dl>
              {selectedRoom.status === 'vacant' && (
                <div className="border-t border-border p-5">
                  <div className="mb-4 flex items-start gap-2 text-xs leading-5 text-muted"><UserRoundPlus className="mt-0.5 h-4 w-4 shrink-0 text-navy" />Phòng đang trống. Thêm người thuê để tạo tài khoản cư dân và hợp đồng.</div>
                  <button type="button" onClick={() => void openAddRenter()} className="inline-flex h-10 w-full items-center justify-center gap-2 bg-navy px-3 text-sm font-medium text-white hover:bg-navy-light"><UserRoundPlus className="h-4 w-4" />Thêm người thuê</button>
                </div>
              )}
              {selectedRoom.status === 'maintenance' && <p className="border-t border-border px-5 py-4 text-xs text-muted"><AlertTriangle className="mr-2 inline h-4 w-4 text-amber-600" />Phòng bảo trì cần được mở lại trước khi thêm hợp đồng thuê.</p>}
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center"><CalendarDays className="mb-3 h-5 w-5 text-muted" /><p className="text-sm font-medium text-charcoal">Chọn một phòng</p><p className="mt-1 text-xs text-muted">Thông tin phòng sẽ hiện tại đây.</p></div>
          )}
        </aside>
      </section>

      {addRoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAddRoomOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="add-room-title" className="my-auto w-full max-w-lg border border-border bg-white p-5 shadow-xl">
            <div className="mb-5 flex items-center justify-between"><div><h2 id="add-room-title" className="text-lg font-semibold text-charcoal">Thêm phòng</h2><p className="mt-1 text-xs text-muted">Phòng sẽ được lưu vào nhà/tòa nhà đang quản lý.</p></div><button type="button" onClick={() => setAddRoomOpen(false)} aria-label="Đóng" className="p-1 text-muted hover:bg-paper"><X className="h-4 w-4" /></button></div>
            <form onSubmit={submitRoom} className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-charcoal">Mã phòng<input required maxLength={32} value={roomForm.code} onChange={event => updateRoomForm('code', event.target.value)} placeholder="Ví dụ: P.201" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Tầng<input required type="number" min="0" max="100" value={roomForm.floor} onChange={event => updateRoomForm('floor', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Loại phòng<input required maxLength={80} value={roomForm.roomType} onChange={event => updateRoomForm('roomType', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Diện tích (m²)<input type="number" min="1" step="0.01" value={roomForm.areaSqm} onChange={event => updateRoomForm('areaSqm', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Sức chứa<input required type="number" min="1" max="100" value={roomForm.capacity} onChange={event => updateRoomForm('capacity', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
              <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setAddRoomOpen(false)} className="h-10 border border-border px-4 text-sm text-charcoal hover:bg-paper">Hủy</button><button disabled={saving} type="submit" className="h-10 bg-navy px-4 text-sm font-medium text-white hover:bg-navy-light disabled:opacity-60">{saving ? 'Đang lưu…' : 'Lưu phòng'}</button></div>
            </form>
          </section>
        </div>
      )}

      {addRenterOpen && selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAddRenterOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="add-renter-title" className="my-auto w-full max-w-2xl border border-border bg-white p-5 shadow-xl">
            <div className="mb-5 flex items-center justify-between"><div><h2 id="add-renter-title" className="text-lg font-semibold text-charcoal">Thêm người thuê · {selectedRoom.code}</h2><p className="mt-1 text-xs text-muted">Chọn cư dân đã có hoặc tạo tài khoản cư dân mới cùng hợp đồng.</p></div><button type="button" onClick={() => setAddRenterOpen(false)} aria-label="Đóng" className="p-1 text-muted hover:bg-paper"><X className="h-4 w-4" /></button></div>
            <div className="mb-4 flex gap-2 border-b border-border"><button type="button" onClick={() => setAssignmentMode('existing')} className={`border-b-2 px-3 py-2 text-sm ${assignmentMode === 'existing' ? 'border-navy font-medium text-navy' : 'border-transparent text-muted'}`}>Chọn cư dân</button><button type="button" onClick={() => setAssignmentMode('new')} className={`border-b-2 px-3 py-2 text-sm ${assignmentMode === 'new' ? 'border-navy font-medium text-navy' : 'border-transparent text-muted'}`}>Tạo cư dân mới</button></div>
            <form onSubmit={submitRenter} className="grid gap-4 sm:grid-cols-2">
              {assignmentMode === 'existing' ? <label className="text-sm text-charcoal sm:col-span-2">Cư dân<select required value={residentId} onChange={event => setResidentId(event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy"><option value="">Chọn cư dân</option>{residentOptions.map(resident => <option key={resident.id} value={resident.id}>{resident.displayName}{resident.email ? ` · ${resident.email}` : ''}</option>)}</select><span className="mt-1 block text-xs text-muted">{residentOptions.length ? 'Chỉ hiện cư dân chưa có phòng đang ở.' : 'Chưa có cư dân độc lập đang trống. Tạo cư dân tại mục Cư dân trước.'}</span></label> : <>
              <label className="text-sm text-charcoal">Họ và tên<input required minLength={2} maxLength={120} value={renterForm.displayName} onChange={event => updateRenterForm('displayName', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Email đăng nhập<input required type="email" maxLength={254} value={renterForm.email} onChange={event => updateRenterForm('email', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Số điện thoại<input value={renterForm.phone} onChange={event => updateRenterForm('phone', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Mật khẩu khởi tạo<input required type="password" minLength={12} maxLength={128} value={renterForm.password} onChange={event => updateRenterForm('password', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">CCCD/CMND<input required minLength={9} maxLength={15} value={renterForm.nationalId} onChange={event => updateRenterForm('nationalId', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              </>}
              <label className="text-sm text-charcoal">Ngày đăng ký<input required type="date" value={renterForm.startsOn} onChange={event => updateRenterForm('startsOn', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Ngày hết hạn<input required type="date" min={renterForm.startsOn} value={renterForm.endsOn} onChange={event => updateRenterForm('endsOn', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Tiền thuê mỗi tháng (đ)<input required type="number" min="0" step="1000" value={renterForm.rentAmountVnd} onChange={event => updateRenterForm('rentAmountVnd', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Tiền cọc (đ)<input required type="number" min="0" step="1000" value={renterForm.requiredDepositVnd} onChange={event => updateRenterForm('requiredDepositVnd', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <p className="text-xs leading-5 text-muted sm:col-span-2">{assignmentMode === 'new' ? 'Số CCCD/CMND được mã hóa trước khi lưu. Tài khoản cư dân được gán vai trò Cư dân trong tổ chức hiện tại.' : 'Hợp đồng mới sẽ liên kết hồ sơ cư dân đã chọn với phòng này.'}</p>
              {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
              <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setAddRenterOpen(false)} className="h-10 border border-border px-4 text-sm text-charcoal hover:bg-paper">Hủy</button><button disabled={saving || (assignmentMode === 'existing' && !residentOptions.length)} type="submit" className="h-10 bg-navy px-4 text-sm font-medium text-white hover:bg-navy-light disabled:opacity-60">{saving ? 'Đang lưu…' : assignmentMode === 'existing' ? 'Gán cư dân và tạo hợp đồng' : 'Tạo người thuê'}</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
