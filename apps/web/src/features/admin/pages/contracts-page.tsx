import * as React from 'react';
import { CalendarDays, FileText, Plus, Printer, RefreshCw, Search, X } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { TableSkeleton } from '@/ported/components/page-skeleton';
import { useToast } from '@/ported/components/toast-provider';
import { RoomRentalContractPreview, type RentalContractRoom } from '@/ported/admin/components/room-rental-contract';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';

type Contract = {
  id: string; contractNumber: string; roomId: string; roomCode: string; floor: number; roomType: string; areaSqm: string; capacity: number;
  residentId: string; residentName: string; residentEmail: string; residentPhone: string | null;
  roomTenants: { name: string; startsOn: string; endsOn: string }[];
  startsOn: string; endsOn: string; rentAmountVnd: string; requiredDepositVnd: string; status: string;
};
type RoomOption = { id: string; code: string; floor: number; capacity: number; occupants: number; rentAmountVnd: string; requiredDepositVnd: string; operationalStatus: string };
type ResidentOption = { id: string; displayName: string; email: string; phone: string | null };
type ContractOptions = { rooms: RoomOption[]; residents: ResidentOption[] };
type ContractState = 'active' | 'upcoming' | 'expired' | 'terminated';

const API = '/api/v1';
const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const dateLabel = (value: string) => value ? new Intl.DateTimeFormat('vi-VN').format(new Date(`${value.slice(0, 10)}T00:00:00`)) : '—';
const moneyLabel = (value: string) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} đ`;
function stateOf(contract: Contract): ContractState {
  if (contract.status === 'terminated') return 'terminated';
  if (contract.endsOn < today()) return 'expired';
  if (contract.startsOn > today()) return 'upcoming';
  return 'active';
}
const stateLabels: Record<ContractState, string> = { active: 'Đang hiệu lực', upcoming: 'Sắp bắt đầu', expired: 'Đã hết hạn', terminated: 'Đã kết thúc' };
const stateClasses: Record<ContractState, string> = { active: 'bg-emerald-50 text-emerald-700', upcoming: 'bg-blue-50 text-blue-700', expired: 'bg-slate-100 text-slate-600', terminated: 'bg-rose-50 text-rose-700' };

export function ContractsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const { notify } = useToast();
  const [contracts, setContracts] = React.useState<Contract[]>([]);
  const [options, setOptions] = React.useState<ContractOptions>({ rooms: [], residents: [] });
  const [selectedId, setSelectedId] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<'all' | ContractState>('all');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [roomId, setRoomId] = React.useState('');
  const [residentId, setResidentId] = React.useState('');
  const [startsOn, setStartsOn] = React.useState(today());
  const [endsOn, setEndsOn] = React.useState(() => {
    const date = new Date(); date.setFullYear(date.getFullYear() + 1);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
  });

  const resolveTenantId = React.useCallback(async () => {
    const savedId = localStorage.getItem('hkdn_tenant_id');
    const response = await fetch(`${API}/me/tenant-memberships`, { credentials: 'include', cache: 'no-store' });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Vui lòng đăng nhập lại.');
    const active = (result?.data ?? []).filter((item: { tenantId: string; status: string }) => item.status === 'active');
    if (savedId && active.some((item: { tenantId: string }) => item.tenantId === savedId)) return savedId;
    if (active.length !== 1) throw new Error('Không xác định được tổ chức đang quản lý. Hãy chọn tổ chức trước.');
    localStorage.setItem('hkdn_tenant_id', active[0]!.tenantId);
    return active[0]!.tenantId as string;
  }, []);

  const request = React.useCallback(async (path: string, init: RequestInit = {}) => {
    const tenantId = await resolveTenantId();
    const response = await fetch(`${API}${path}`, {
      ...init, credentials: 'include', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantId, ...init.headers },
    });
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Không thể hoàn tất yêu cầu.');
    return result;
  }, [resolveTenantId]);

  const load = React.useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [contractResult, optionResult] = await Promise.all([request('/me/contracts'), request('/me/contracts/options')]);
      const nextContracts = (contractResult?.data ?? []) as Contract[];
      setContracts(nextContracts);
      setOptions(optionResult?.data ?? { rooms: [], residents: [] });
      setSelectedId(current => nextContracts.some(item => item.id === current) ? current : nextContracts[0]?.id ?? '');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được danh sách hợp đồng.');
    } finally { setLoading(false); }
  }, [request]);
  React.useEffect(() => { void load(); }, [load]);

  const visibleContracts = React.useMemo(() => {
    const term = query.trim().toLocaleLowerCase('vi');
    return contracts.filter(contract => {
      const state = stateOf(contract);
      const matchFilter = filter === 'all' || filter === state;
      const matchText = !term || [contract.contractNumber, contract.roomCode, contract.residentName, contract.residentEmail].some(value => value.toLocaleLowerCase('vi').includes(term));
      return matchFilter && matchText;
    });
  }, [contracts, filter, query]);
  const selected = contracts.find(item => item.id === selectedId) ?? null;
  const createRoom = options.rooms.find(room => room.id === roomId);
  const activeCount = contracts.filter(item => stateOf(item) === 'active').length;
  const upcomingCount = contracts.filter(item => stateOf(item) === 'upcoming').length;

  function openCreate() {
    setRoomId(options.rooms.find(room => room.operationalStatus === 'available')?.id ?? '');
    setResidentId(options.residents[0]?.id ?? '');
    setStartsOn(today());
    const date = new Date(); date.setFullYear(date.getFullYear() + 1); date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    setEndsOn(date.toISOString().slice(0, 10));
    setError(''); setCreateOpen(true);
  }

  async function createContract(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const result = await request('/me/contracts', { method: 'POST', body: JSON.stringify({ roomId, residentId, startsOn, endsOn }) });
      setCreateOpen(false); notify(`Đã tạo hợp đồng ${result?.data?.contractNumber ?? ''}.`); await load();
      if (result?.data?.id) setSelectedId(result.data.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tạo được hợp đồng.'); }
    finally { setSaving(false); }
  }

  async function terminateContract(contract: Contract) {
    if (role !== 'admin' || !window.confirm(`Kết thúc hợp đồng ${contract.contractNumber} của ${contract.residentName}?`)) return;
    setSaving(true);
    try {
      await request(`/me/contracts/${contract.id}/terminate`, { method: 'PATCH', body: '{}' });
      notify(`Đã kết thúc hợp đồng ${contract.contractNumber}.`); await load();
    } catch (cause) { notify(cause instanceof Error ? cause.message : 'Không thể kết thúc hợp đồng.', 'error'); }
    finally { setSaving(false); }
  }

  const previewRoom: RentalContractRoom | null = selected ? {
    code: selected.roomCode, floor: String(selected.floor), roomType: selected.roomType, areaSqm: selected.areaSqm,
    capacity: String(selected.capacity), rentAmountVnd: selected.rentAmountVnd,
    requiredDepositVnd: selected.requiredDepositVnd, occupants: 1,
    tenants: selected.roomTenants.length ? selected.roomTenants : [{ name: selected.residentName, startsOn: selected.startsOn, endsOn: selected.endsOn }],
  } : null;

  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
      <div><p className="text-xs uppercase tracking-wide text-muted">Phòng & cư dân</p><h1 className="text-2xl font-semibold text-charcoal">Hợp đồng</h1><p className="mt-1 text-sm text-muted">Theo dõi thời hạn thuê, người ở và điều khoản theo từng phòng.</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex h-10 items-center gap-2 border border-border bg-white px-3 text-sm"><RefreshCw className="h-4 w-4"/>Làm mới</button><button type="button" onClick={openCreate} className="inline-flex h-10 items-center gap-2 bg-navy px-4 text-sm font-medium text-white"><Plus className="h-4 w-4"/>Tạo hợp đồng</button></div>
    </header>

    <section className="grid gap-3 sm:grid-cols-3">
      {[['Tổng hợp đồng', String(contracts.length)], ['Đang hiệu lực', String(activeCount)], ['Sắp bắt đầu', String(upcomingCount)]].map(([label, value]) => <div key={label} className="border border-border bg-white px-4 py-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums text-charcoal">{loading ? '—' : value}</p></div>)}
    </section>

    {error && !createOpen && <p role="alert" className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 border border-border bg-white">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
          <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"/><span className="sr-only">Tìm hợp đồng</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm mã hợp đồng, phòng hoặc cư dân" className="h-10 w-full border border-border pl-9 pr-3 text-sm outline-none focus:border-navy"/></label>
          <select value={filter} onChange={event => setFilter(event.target.value as typeof filter)} aria-label="Lọc trạng thái hợp đồng" className="h-10 border border-border bg-white px-3 text-sm"><option value="all">Tất cả trạng thái</option><option value="active">Đang hiệu lực</option><option value="upcoming">Sắp bắt đầu</option><option value="expired">Đã hết hạn</option><option value="terminated">Đã kết thúc</option></select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-paper text-xs text-muted"><tr>{['Mã hợp đồng','Phòng','Cư dân','Thời hạn','Tiền thuê/tháng','Trạng thái'].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
            {!loading && <tbody className="divide-y divide-border">{visibleContracts.map(contract => { const state = stateOf(contract); return <tr key={contract.id} onClick={() => setSelectedId(contract.id)} className={`cursor-pointer hover:bg-paper ${contract.id === selectedId ? 'bg-slate-50' : ''}`}><td className="px-4 py-3 font-medium text-navy">{contract.contractNumber}</td><td className="px-4 py-3">{contract.roomCode}</td><td className="px-4 py-3"><div className="font-medium text-charcoal">{contract.residentName}</div><div className="text-xs text-muted">{contract.residentEmail}</div></td><td className="px-4 py-3 whitespace-nowrap text-muted">{dateLabel(contract.startsOn)} – {dateLabel(contract.endsOn)}</td><td className="px-4 py-3 whitespace-nowrap">{moneyLabel(contract.rentAmountVnd)}</td><td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${stateClasses[state]}`}>{stateLabels[state]}</span></td></tr>; })}</tbody>}
          </table>
          {loading && <TableSkeleton columns={6} rows={5}/>}
          {!loading && !visibleContracts.length && <div className="p-10 text-center"><FileText className="mx-auto h-7 w-7 text-muted"/><p className="mt-2 text-sm font-medium text-charcoal">{contracts.length ? 'Không có hợp đồng phù hợp' : 'Chưa có hợp đồng'}</p><p className="mt-1 text-xs text-muted">{contracts.length ? 'Thử đổi từ khóa hoặc trạng thái lọc.' : 'Tạo hợp đồng từ phòng và cư dân đang hoạt động.'}</p></div>}
        </div>
      </div>

      <aside className="border border-border bg-white">
        {selected ? <>
          <div className="flex items-start justify-between border-b border-border px-5 py-4"><div><p className="text-xs text-muted">Chi tiết hợp đồng</p><h2 className="mt-1 text-lg font-semibold text-charcoal">{selected.contractNumber}</h2><p className="mt-1 text-sm text-muted">Phòng {selected.roomCode} · Tầng {selected.floor}</p></div><FileText className="h-5 w-5 text-muted"/></div>
          <dl className="divide-y divide-border px-5">
            {[['Cư dân', selected.residentName], ['Email', selected.residentEmail], ['Điện thoại', selected.residentPhone || '—'], ['Ngày bắt đầu', dateLabel(selected.startsOn)], ['Ngày hết hạn', dateLabel(selected.endsOn)], ['Tiền thuê/tháng', moneyLabel(selected.rentAmountVnd)], ['Tiền cọc phòng', moneyLabel(selected.requiredDepositVnd)]].map(([label, value]) => <div key={label} className="flex items-start justify-between gap-4 py-3"><dt className="text-sm text-muted">{label}</dt><dd className="text-right text-sm font-medium text-charcoal">{value}</dd></div>)}
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-border p-4"><button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex h-9 flex-1 items-center justify-center gap-2 border border-border px-3 text-sm hover:bg-paper"><Printer className="h-4 w-4"/>Xem / in hợp đồng</button>{role === 'admin' && stateOf(selected) === 'active' && <button type="button" disabled={saving} onClick={() => void terminateContract(selected)} className="h-9 border border-rose-200 px-3 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-50">Kết thúc</button>}</div>
          {role === 'manager' && <p className="border-t border-border px-5 py-3 text-xs leading-5 text-muted">Manager có thể xem và tạo hợp đồng mới. Chỉ Admin được kết thúc hợp đồng.</p>}
        </> : <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center"><CalendarDays className="mb-3 h-5 w-5 text-muted"/><p className="text-sm font-medium text-charcoal">Chọn một hợp đồng</p><p className="mt-1 text-xs text-muted">Thông tin hợp đồng sẽ hiện tại đây.</p></div>}
      </aside>
    </section>

    {createOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCreateOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="create-contract-title" className="my-auto w-full max-w-2xl border border-border bg-white p-5 shadow-xl">
        <div className="mb-5 flex items-start justify-between"><div><h2 id="create-contract-title" className="text-lg font-semibold text-charcoal">Tạo hợp đồng thuê</h2><p className="mt-1 text-xs text-muted">Giá thuê và tiền cọc được lấy từ thông tin phòng; không nhân theo số người ở.</p></div><button type="button" onClick={() => setCreateOpen(false)} aria-label="Đóng" className="p-1 text-muted"><X className="h-4 w-4"/></button></div>
        <form onSubmit={createContract} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-charcoal sm:col-span-2">Phòng<select required value={roomId} onChange={event => setRoomId(event.target.value)} className="mt-1 h-10 w-full border border-border bg-white px-3"><option value="">Chọn phòng</option>{options.rooms.map(room => <option key={room.id} value={room.id} disabled={room.operationalStatus !== 'available'}>{room.code} · Tầng {room.floor} · Hiện ở {room.occupants}/{room.capacity} người{room.operationalStatus !== 'available' ? ' · Bảo trì' : ''}</option>)}</select></label>
          <label className="text-sm text-charcoal sm:col-span-2">Cư dân<select required value={residentId} onChange={event => setResidentId(event.target.value)} className="mt-1 h-10 w-full border border-border bg-white px-3"><option value="">Chọn cư dân</option>{options.residents.map(resident => <option key={resident.id} value={resident.id}>{resident.displayName} · {resident.email}</option>)}</select></label>
          <label className="text-sm text-charcoal">Ngày bắt đầu<input required type="date" value={startsOn} onChange={event => setStartsOn(event.target.value)} className="mt-1 h-10 w-full border border-border px-3"/></label>
          <label className="text-sm text-charcoal">Ngày hết hạn<input required type="date" min={startsOn} value={endsOn} onChange={event => setEndsOn(event.target.value)} className="mt-1 h-10 w-full border border-border px-3"/></label>
          {createRoom && <div className="border border-border bg-paper p-3 text-sm sm:col-span-2"><p className="font-medium text-charcoal">Điều khoản theo phòng {createRoom.code}</p><p className="mt-1 text-muted">Tiền thuê: {moneyLabel(createRoom.rentAmountVnd)}/tháng · Tiền cọc: {moneyLabel(createRoom.requiredDepositVnd)} · Sức chứa: {createRoom.capacity} người</p></div>}
          {!options.residents.length && <p className="text-sm text-amber-800 sm:col-span-2">Chưa có cư dân đang hoạt động. Hãy tạo hồ sơ cư dân trước.</p>}
          {!options.rooms.some(room => room.operationalStatus === 'available') && <p className="text-sm text-amber-800 sm:col-span-2">Hiện không có phòng sẵn sàng cho thuê.</p>}
          {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setCreateOpen(false)} className="h-10 border border-border px-4">Hủy</button><button disabled={saving || !options.residents.length || !options.rooms.some(room => room.operationalStatus === 'available')} className="h-10 bg-navy px-4 font-medium text-white disabled:opacity-60">{saving ? 'Đang lưu…' : 'Tạo hợp đồng'}</button></div>
        </form>
      </section>
    </div>}
    {previewOpen && previewRoom && <RoomRentalContractPreview room={previewRoom} onClose={() => setPreviewOpen(false)}/>}
  </div>;
}
