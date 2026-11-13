'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { TableSkeleton } from '@/ported/components/page-skeleton';
import type { FormEvent } from 'react';
import { AlertTriangle, CalendarDays, Pencil, Plus, Search, Trash2, UserRoundPlus, X } from 'lucide-react';
import { useToast } from '@/ported/components/toast-provider';
import { RoomRentalContractLink, RoomRentalContractPreview, type RentalContractRoom } from '@/ported/admin/components/room-rental-contract';

type RoomStatus = 'full' | 'available' | 'maintenance';
type Room = {
  id: string;
  code: string;
  displayName: string;
  floor: number;
  roomType: string | null;
  areaSqm: string | null;
  capacity: number;
  rentAmountVnd: string;
  requiredDepositVnd: string;
  operationalStatus: string;
  createdAt: string;
  tenantName: string | null;
  tenantNames: string[];
  currentTenants: { residentId: string; contractId: string; displayName: string; startsOn: string; endsOn: string; rentAmountVnd: string }[];
  occupants: number;
  contractId: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  status: RoomStatus;
};
type TenantMembership = { tenantId: string; status: string };
type ResidentOption = { id: string; displayName: string; email: string | null; status: string; roomCode: string | null };

const API = '/api/v1';
const statusLabels: Record<RoomStatus, string> = {
  full: 'Đầy', available: 'Còn chỗ', maintenance: 'Bảo trì',
};
const statusStyles: Record<RoomStatus, string> = {
  full: 'bg-emerald-500', available: 'bg-rose-500', maintenance: 'bg-amber-400',
};
const statusTileStyles: Record<RoomStatus, string> = {
  full: 'border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-700',
  available: 'border-rose-700 bg-rose-600 text-white hover:bg-rose-700',
  maintenance: 'border-amber-400 bg-amber-300 text-amber-950 hover:bg-amber-400',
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
  const [canManageContractLifecycle, setCanManageContractLifecycle] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [selectedContractId, setSelectedContractId] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RoomStatus>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [contractPreviewOpen, setContractPreviewOpen] = useState(false);
  const [addRenterOpen, setAddRenterOpen] = useState(false);
  const [residentOptions, setResidentOptions] = useState<ResidentOption[]>([]);
  const [assignmentMode, setAssignmentMode] = useState<'new' | 'existing'>('new');
  const [residentId, setResidentId] = useState('');
  const [roomForm, setRoomForm] = useState({ code: '', floor: '', roomType: '', areaSqm: '', capacity: '', rentAmountVnd: '', requiredDepositVnd: '' });
  const [renterForm, setRenterForm] = useState({
    displayName: '', email: '', phone: '', password: '', nationalId: '',
    startsOn: localDateValue(), endsOn: localDateValue(new Date(new Date().setFullYear(new Date().getFullYear() + 1))),
  });
  const { notify } = useToast();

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
      const [result, roleResult] = await Promise.all([request('/me/rooms'), request('/me/tenant-memberships/roles')]);
      setRooms(result?.data ?? []);
      setCanManageContractLifecycle(roleResult?.canManage === true);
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
    () => [...new Set(filteredRooms.map((room) => room.floor))].sort((a, b) => a - b),
    [filteredRooms],
  );
  const selectedRoom = rooms.find((room) => room.id === selectedId) ?? null;
  const selectedTenant = selectedRoom?.currentTenants.find((tenant) => tenant.contractId === selectedContractId)
    ?? selectedRoom?.currentTenants[0]
    ?? null;

  useEffect(() => {
    if (!selectedRoom?.currentTenants.some((tenant) => tenant.contractId === selectedContractId)) {
      setSelectedContractId(selectedRoom?.currentTenants[0]?.contractId ?? '');
    }
  }, [selectedRoom, selectedContractId]);

  async function submitRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setSaving(true);
    try {
      const result = await request(editingRoomId ? `/me/rooms/${editingRoomId}` : '/me/rooms', {
        method: editingRoomId ? 'PATCH' : 'POST',
        body: JSON.stringify({
          code: roomForm.code,
          floor: Number(roomForm.floor),
          roomType: roomForm.roomType,
          areaSqm: roomForm.areaSqm ? Number(roomForm.areaSqm) : null,
          capacity: Number(roomForm.capacity),
          rentAmountVnd: Number(roomForm.rentAmountVnd),
          requiredDepositVnd: Number(roomForm.requiredDepositVnd),
        }),
      });
      await loadRooms();
      setSelectedId(result.data.id);
      setRoomForm({ code: '', floor: '', roomType: '', areaSqm: '', capacity: '', rentAmountVnd: '', requiredDepositVnd: '' });
      setAddRoomOpen(false);
      notify(editingRoomId ? 'Đã cập nhật thông tin phòng.' : 'Đã tạo phòng.');
      setEditingRoomId(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không lưu được thông tin phòng.';
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function submitRenter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRoom) return;
    setError(''); setSaving(true);
    try {
      await request(`/me/rooms/${selectedRoom.id}/${assignmentMode === 'existing' ? 'residents' : 'renters'}`, {
        method: 'POST',
        body: JSON.stringify(assignmentMode === 'existing' ? {
          residentId, startsOn: renterForm.startsOn, endsOn: renterForm.endsOn,
        } : renterForm),
      });
      await loadRooms();
      setAddRenterOpen(false);
      setRenterForm({
        displayName: '', email: '', phone: '', password: '', nationalId: '',
        startsOn: localDateValue(), endsOn: localDateValue(new Date(new Date().setFullYear(new Date().getFullYear() + 1))),
      });
      notify(assignmentMode === 'existing' ? 'Đã gán cư dân vào phòng và tạo hợp đồng.' : 'Đã tạo tài khoản cư dân và hợp đồng cho phòng.');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không thêm được người thuê.';
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function releaseRoom() {
    if (!selectedRoom || !selectedTenant) return;
    const confirmed = window.confirm(`Kết thúc hợp đồng của ${selectedTenant.displayName} tại phòng ${selectedRoom.code}? Những người thuê khác vẫn ở lại phòng.`);
    if (!confirmed) return;
    setError(''); setSaving(true);
    try {
      await request(`/me/rooms/${selectedRoom.id}/terminate`, {
        method: 'POST',
        body: JSON.stringify({ contractId: selectedTenant.contractId }),
      });
      await loadRooms();
      notify(`Đã kết thúc hợp đồng của ${selectedTenant.displayName} tại phòng ${selectedRoom.code}.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không thể cho người thuê rời phòng.';
      notify(message, 'error');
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
    setError(''); setAssignmentMode('new'); setResidentId('');
    setAddRenterOpen(true);
    try {
      const result = await request('/me/rooms/resident-options');
      setResidentOptions((result?.data ?? []).filter((resident: ResidentOption) => resident.status === 'active' && !resident.roomCode));
    } catch (cause) {
      setResidentOptions([]);
      setError(cause instanceof Error ? cause.message : 'Không tải được danh sách cư dân.');
    }
  }

  function openEditRoom(room: Room) {
    setError(''); setEditingRoomId(room.id);
    setRoomForm({ code: room.code, floor: String(room.floor), roomType: room.roomType ?? 'Căn hộ', areaSqm: room.areaSqm ?? '', capacity: String(room.capacity), rentAmountVnd: room.rentAmountVnd, requiredDepositVnd: room.requiredDepositVnd });
    setAddRoomOpen(true);
  }

  async function deleteRoom(room: Room) {
    if (room.occupants > 0) return;
    if (!window.confirm(`Xóa phòng ${room.code}? Phòng sẽ được lưu trữ và không còn hiện trên sơ đồ.`)) return;
    setSaving(true);
    try {
      await request(`/me/rooms/${room.id}`, { method: 'DELETE' });
      setSelectedId(current => current === room.id ? '' : current);
      await loadRooms();
      notify(`Đã xóa phòng ${room.code}.`);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : 'Không xóa được phòng.', 'error');
    } finally { setSaving(false); }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-charcoal">Phòng</h1>
          <p className="mt-1 text-sm text-muted">Sơ đồ phòng theo tầng, sức chứa và tình trạng hiện tại.</p>
        </div>
        <button type="button" onClick={() => { setError(''); setEditingRoomId(null); setRoomForm({ code: '', floor: '', roomType: '', areaSqm: '', capacity: '', rentAmountVnd: '', requiredDepositVnd: '' }); setAddRoomOpen(true); }} className="inline-flex h-10 items-center justify-center gap-2 bg-navy px-4 text-sm font-medium text-white hover:bg-navy-light">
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
          <option value="full">Đầy</option>
          <option value="available">Còn chỗ</option>
          <option value="maintenance">Bảo trì</option>
        </select>
        <span className="text-xs text-muted">{loading ? 'Đang tải…' : `${filteredRooms.length}/${rooms.length} phòng`}</span>
      </section>

      <div aria-label="Chú thích trạng thái phòng" className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
        {(['full', 'available', 'maintenance'] as const).map(status => <span key={status} className="inline-flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-sm ${statusStyles[status]}`} />{statusLabels[status]}</span>)}
      </div>

      {error && !addRoomOpen && !addRenterOpen && <p role="alert" className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          {loading ? (
            <TableSkeleton columns={3} rows={5}/>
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
                <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3 p-4 sm:grid-cols-[repeat(auto-fill,minmax(164px,1fr))]">
                  {floorRooms.map(room => (
                    <button key={room.id} type="button" onClick={() => { setSelectedId(room.id); setSelectedContractId(room.currentTenants[0]?.contractId ?? ''); }} aria-pressed={room.id === selectedId} aria-label={`${room.code}, ${statusLabels[room.status]}, ${room.occupants} trên ${room.capacity} người`} className={`flex aspect-[1.18] min-h-32 flex-col justify-between border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${statusTileStyles[room.status]} ${room.id === selectedId ? 'ring-2 ring-navy ring-offset-2' : ''}`}>
                      <div className="flex items-start justify-between gap-2"><span className="truncate text-base font-semibold">{room.code}</span><span className="shrink-0 text-[10px] font-medium uppercase tracking-wide opacity-80">T{room.floor}</span></div>
                      <div><p className="text-lg font-semibold tabular-nums">{room.occupants}/{room.capacity} <span className="text-xs font-medium">người</span></p><p className="mt-1 text-xs font-semibold">{statusLabels[room.status]}</p></div>
                    </button>
                  ))}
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
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Sức chứa</dt><dd className="text-right font-medium text-charcoal">{selectedRoom.occupants}/{selectedRoom.capacity} người</dd></div>
                {selectedRoom.occupants > 0 && <div className="flex items-start justify-between gap-4 py-4"><dt className="shrink-0 text-muted">Người thuê</dt><dd className="text-right font-medium text-charcoal">{selectedRoom.tenantNames.length ? selectedRoom.tenantNames.join(', ') : selectedRoom.tenantName ?? '—'}</dd></div>}
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Ngày đăng ký</dt><dd className="text-right text-charcoal">{dateLabel(selectedTenant?.startsOn ?? selectedRoom.registeredAt)}</dd></div>
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Ngày hết hạn</dt><dd className="text-right text-charcoal">{dateLabel(selectedTenant?.endsOn ?? selectedRoom.expiresAt)}</dd></div>
                {selectedRoom.occupants > 0 ? (
                  <>
                    {daysUntil(selectedTenant?.endsOn ?? selectedRoom.expiresAt) !== null && <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Thời hạn còn lại</dt><dd className="text-right text-charcoal">{daysUntil(selectedTenant?.endsOn ?? selectedRoom.expiresAt)! >= 0 ? `Còn ${daysUntil(selectedTenant?.endsOn ?? selectedRoom.expiresAt)} ngày` : `Đã quá hạn ${Math.abs(daysUntil(selectedTenant?.endsOn ?? selectedRoom.expiresAt)!)} ngày`}</dd></div>}
                  </>
                ) : null}
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Tiền thuê/tháng</dt><dd className="text-right font-medium text-charcoal">{moneyLabel(selectedRoom.rentAmountVnd)}</dd></div>
                <div className="flex items-center justify-between gap-4 py-4"><dt className="text-muted">Tiền cọc phòng</dt><dd className="text-right font-medium text-charcoal">{moneyLabel(selectedRoom.requiredDepositVnd)}</dd></div>
              </dl>
              <div className="border-t border-border p-4"><RoomRentalContractLink onClick={() => setContractPreviewOpen(true)} /></div>
              <div className="flex gap-2 border-t border-border p-4">
                <button type="button" onClick={() => openEditRoom(selectedRoom)} className="inline-flex h-9 flex-1 items-center justify-center gap-2 border border-border text-sm text-charcoal hover:bg-paper"><Pencil className="h-4 w-4"/>Sửa phòng</button>
                <button type="button" onClick={() => void deleteRoom(selectedRoom)} disabled={saving || selectedRoom.occupants > 0} title={selectedRoom.occupants > 0 ? 'Kết thúc hợp đồng trước khi xóa phòng' : 'Xóa phòng'} className="inline-flex h-9 flex-1 items-center justify-center gap-2 border border-rose-200 text-sm text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"><Trash2 className="h-4 w-4"/>Xóa phòng</button>
              </div>
              {selectedRoom.status === 'available' && (
                <div className="border-t border-border p-5">
                  <div className="mb-4 flex items-start gap-2 text-xs leading-5 text-muted"><UserRoundPlus className="mt-0.5 h-4 w-4 shrink-0 text-navy" />Còn {selectedRoom.capacity - selectedRoom.occupants} chỗ trong phòng này.</div>
                  <button type="button" onClick={() => void openAddRenter()} className="inline-flex h-10 w-full items-center justify-center gap-2 bg-navy px-3 text-sm font-medium text-white hover:bg-navy-light"><UserRoundPlus className="h-4 w-4" />Thêm người thuê</button>
                </div>
              )}
              {selectedRoom.occupants > 0 && (
                <div className="border-t border-border p-5">
                  {canManageContractLifecycle ? <>
                    {selectedRoom.currentTenants.length > 1 && <label className="mb-3 block text-xs text-muted">Chọn người rời phòng<select value={selectedTenant?.contractId ?? ''} onChange={event => setSelectedContractId(event.target.value)} className="mt-1 h-10 w-full border border-border bg-white px-3 text-sm text-charcoal outline-none focus:border-navy">{selectedRoom.currentTenants.map(tenant => <option key={tenant.contractId} value={tenant.contractId}>{tenant.displayName}</option>)}</select></label>}
                    <button type="button" onClick={() => void releaseRoom()} disabled={saving} className="inline-flex h-10 w-full items-center justify-center gap-2 border border-rose-300 px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60">
                      {saving ? 'Đang cập nhật…' : selectedRoom.currentTenants.length > 1 ? 'Cho người đã chọn rời phòng' : 'Cho người thuê rời phòng'}
                    </button>
                    <p className="mt-2 text-xs leading-5 text-muted">Chỉ hợp đồng của người được chọn kết thúc. Những người thuê khác và phòng vẫn được giữ.</p>
                  </> : <p className="text-xs leading-5 text-muted">Chỉ Admin được kết thúc hợp đồng. Manager có thể xem phòng và thêm hợp đồng mới.</p>}
                </div>
              )}
              {selectedRoom.status === 'maintenance' && <p className="border-t border-border px-5 py-4 text-xs text-muted"><AlertTriangle className="mr-2 inline h-4 w-4 text-amber-600" />Phòng bảo trì cần được mở lại trước khi thêm hợp đồng thuê.</p>}
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center"><CalendarDays className="mb-3 h-5 w-5 text-muted" /><p className="text-sm font-medium text-charcoal">Chọn một phòng</p><p className="mt-1 text-xs text-muted">Thông tin phòng sẽ hiện tại đây.</p></div>
          )}
        </aside>
      </section>

      {contractPreviewOpen && selectedRoom && <RoomRentalContractPreview room={{
        code: selectedRoom.code,
        floor: String(selectedRoom.floor),
        roomType: selectedRoom.roomType ?? 'Phòng',
        areaSqm: selectedRoom.areaSqm ?? '',
        capacity: String(selectedRoom.capacity),
        rentAmountVnd: selectedRoom.rentAmountVnd,
        requiredDepositVnd: selectedRoom.requiredDepositVnd,
        occupants: selectedRoom.occupants,
        tenants: selectedRoom.currentTenants.map(tenant => ({ name: tenant.displayName, startsOn: tenant.startsOn, endsOn: tenant.endsOn })),
      } satisfies RentalContractRoom} onClose={() => setContractPreviewOpen(false)} />}

      {addRoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAddRoomOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="add-room-title" className="my-auto w-full max-w-lg border border-border bg-white p-5 shadow-xl">
            <div className="mb-5 flex items-center justify-between"><div><h2 id="add-room-title" className="text-lg font-semibold text-charcoal">{editingRoomId ? 'Sửa phòng' : 'Thêm phòng'}</h2><p className="mt-1 text-xs text-muted">Thông tin phòng được lưu vào nhà/tòa nhà đang quản lý.</p></div><button type="button" onClick={() => setAddRoomOpen(false)} aria-label="Đóng" className="p-1 text-muted hover:bg-paper"><X className="h-4 w-4" /></button></div>
            <form onSubmit={submitRoom} className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-charcoal">Mã phòng<input required maxLength={32} value={roomForm.code} onChange={event => updateRoomForm('code', event.target.value)} placeholder="P.201" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Tầng<input required type="number" min="0" max="100" value={roomForm.floor} onChange={event => updateRoomForm('floor', event.target.value)} placeholder="1" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Loại phòng<input required maxLength={80} value={roomForm.roomType} onChange={event => updateRoomForm('roomType', event.target.value)} placeholder="Căn hộ" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Diện tích (m²)<input type="number" min="1" step="0.01" value={roomForm.areaSqm} onChange={event => updateRoomForm('areaSqm', event.target.value)} placeholder="25" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Sức chứa<input required type="number" min="1" max="100" value={roomForm.capacity} onChange={event => updateRoomForm('capacity', event.target.value)} placeholder="2" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Tiền thuê mỗi tháng (đ)<input required type="number" min="0" step="1000" value={roomForm.rentAmountVnd} onChange={event => updateRoomForm('rentAmountVnd', event.target.value)} placeholder="2000000" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Tiền cọc phòng (đ)<input required type="number" min="0" step="1000" value={roomForm.requiredDepositVnd} onChange={event => updateRoomForm('requiredDepositVnd', event.target.value)} placeholder="1000000" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
              <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setAddRoomOpen(false)} className="h-10 border border-border px-4 text-sm text-charcoal hover:bg-paper">Hủy</button><button disabled={saving} type="submit" className="h-10 bg-navy px-4 text-sm font-medium text-white hover:bg-navy-light disabled:opacity-60">{saving ? 'Đang lưu…' : editingRoomId ? 'Lưu thay đổi' : 'Lưu phòng'}</button></div>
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
              <label className="text-sm text-charcoal">Họ và tên<input required minLength={2} maxLength={120} value={renterForm.displayName} onChange={event => updateRenterForm('displayName', event.target.value)} placeholder="Nguyễn Văn An" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Email đăng nhập<input required type="email" maxLength={254} value={renterForm.email} onChange={event => updateRenterForm('email', event.target.value)} placeholder="an@email.com" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Số điện thoại<input value={renterForm.phone} onChange={event => updateRenterForm('phone', event.target.value)} placeholder="0901234567" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">Mật khẩu khởi tạo<input required type="password" minLength={12} maxLength={128} value={renterForm.password} onChange={event => updateRenterForm('password', event.target.value)} placeholder="Ít nhất 12 ký tự" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              <label className="text-sm text-charcoal">CCCD/CMND<input required minLength={9} maxLength={15} value={renterForm.nationalId} onChange={event => updateRenterForm('nationalId', event.target.value)} placeholder="9–12 chữ số" className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /></label>
              </>}
              <label className="text-sm text-charcoal">Ngày đăng ký<input required type="date" value={renterForm.startsOn} onChange={event => updateRenterForm('startsOn', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /><span className="mt-1 block text-xs text-muted">Chọn ngày bắt đầu thuê.</span></label>
              <label className="text-sm text-charcoal">Ngày hết hạn<input required type="date" min={renterForm.startsOn} value={renterForm.endsOn} onChange={event => updateRenterForm('endsOn', event.target.value)} className="mt-1 h-10 w-full border border-border px-3 text-sm outline-none focus:border-navy" /><span className="mt-1 block text-xs text-muted">Chọn ngày kết thúc hợp đồng.</span></label>
              <p className="text-sm text-muted sm:col-span-2">Phòng này có tiền thuê {moneyLabel(selectedRoom.rentAmountVnd)}/tháng và tiền cọc {moneyLabel(selectedRoom.requiredDepositVnd)} cho cả phòng. Thêm người ở không làm tăng các khoản này.</p>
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
