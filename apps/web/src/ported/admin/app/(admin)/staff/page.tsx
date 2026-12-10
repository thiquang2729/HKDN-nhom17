'use client';

import { useCallback, useEffect, useState } from 'react';
import { TableSkeleton } from '@/ported/components/page-skeleton';
import { BriefcaseBusiness, Building2, Pencil, Plus, RefreshCw, Trash2, UserPlus, X } from 'lucide-react';
import { useToast } from '@/ported/components/toast-provider';
import { useActionConfirmation } from '@/components/ui/action-confirmation';

type Staff = { id: string; displayName: string; email: string | null; role: string; status: 'active' | 'invited' | 'suspended' | 'revoked'; facilityIds: string[] };
type Role = { code: string; name: string; assignable?: boolean };
type Facility = { id: string; name: string; code: string };
const API = '/api/v1';
const statusNames: Record<Staff['status'], string> = { active: 'Đang hoạt động', invited: 'Chờ lời mời', suspended: 'Đang đình chỉ', revoked: 'Đã xóa khỏi tổ chức' };

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [canManageStaff, setCanManageStaff] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [form, setForm] = useState({ displayName: '', email: '', password: '', roleCode: 'manager', facilityIds: [] as string[] });
  const { notify } = useToast(); const confirmAction = useActionConfirmation();

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const tenantId = localStorage.getItem('hkdn_tenant_id');
    if (!tenantId) throw new Error('Chưa chọn tổ chức. Hãy đăng nhập lại và chọn tổ chức quản lý.');
    const response = await fetch(API + path, { ...init, credentials: 'include', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantId, ...init.headers } });
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Yêu cầu không thành công.');
    return result;
  }, []);

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const [staffResult, roleResult, facilityResult] = await Promise.all([
        request('/me/tenant-memberships/members'),
        request('/me/tenant-memberships/roles'),
        request('/me/tenant-memberships/facilities'),
      ]);
      setStaff(staffResult?.data ?? []);
      setRoles(roleResult?.data ?? []);
      setFacilities(facilityResult?.data ?? []);
      setCanManageStaff(staffResult?.canManage === true);
      if (roleResult?.data?.length && !roleResult.data.some((role: Role) => role.code === form.roleCode)) setForm(current => ({ ...current, roleCode: roleResult.data[0]!.code }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tải được danh sách nhân sự.'); }
    finally { setBusy(false); }
  }, [request, form.roleCode]);
  useEffect(() => { void load(); }, [load]);

  function openCreate() {
    setEditing(null); setError(''); setForm(current => ({ displayName: '', email: '', password: '', roleCode: current.roleCode, facilityIds: facilities.length === 1 ? [facilities[0]!.id] : [] })); setModal('create');
  }
  function openEdit(item: Staff) {
    if (!canManageStaff || item.role !== 'manager') return;
    setEditing(item); setError(''); setForm({ displayName: item.displayName, email: item.email || '', password: '', roleCode: item.role, facilityIds: item.facilityIds }); setModal('edit');
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    if (!form.facilityIds.length) { setBusy(false); setError('Hãy chọn ít nhất một nhà/tòa nhà cho nhân sự.'); return; }
    try {
      if (modal === 'create') {
        const result = await request('/me/tenant-memberships/invitations', { method: 'POST', body: JSON.stringify({ displayName: form.displayName, email: form.email.trim().toLowerCase(), ...(form.password ? { password: form.password } : {}), roleCode: form.roleCode, facilityIds: form.facilityIds }) });
        notify(result?.data?.accountCreated ? `Đã tạo tài khoản nhân sự ${result.data.email}.` : `Đã gửi lời mời tham gia tổ chức tới ${result?.data?.email}.`);
      } else if (editing) {
        await request(`/me/tenant-memberships/members/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ displayName: form.displayName, roleCode: form.roleCode, facilityIds: form.facilityIds }) });
        notify('Đã cập nhật thông tin và phạm vi làm việc của nhân sự.');
      }
      setModal(null); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không lưu được nhân sự.'); }
    finally { setBusy(false); }
  }

  async function updateStatus(item: Staff, status: Staff['status']) {
    setError('');
    try { await request(`/me/tenant-memberships/members/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); notify(`Đã cập nhật trạng thái nhân sự ${item.displayName}.`); await load(); }
    catch (cause) { notify(cause instanceof Error ? cause.message : 'Không cập nhật được trạng thái nhân sự.', 'error'); }
  }

  async function remove(item: Staff) {
    if (!(await confirmAction({ title: "Xóa nhân sự", description: `Xóa ${item.displayName} khỏi danh sách nhân sự? Tài khoản và lịch sử hoạt động sẽ được giữ lại, quyền truy cập tổ chức sẽ bị thu hồi.`, confirmLabel: "Xóa nhân sự" }))) return;
    setError('');
    try { await request(`/me/tenant-memberships/members/${item.id}`, { method: 'DELETE' }); notify(`Đã xóa ${item.displayName} khỏi tổ chức.`); await load(); }
    catch (cause) { notify(cause instanceof Error ? cause.message : 'Không xóa được nhân sự.', 'error'); }
  }

  function toggleFacility(id: string) {
    setForm(current => ({ ...current, facilityIds: current.facilityIds.includes(id) ? current.facilityIds.filter(value => value !== id) : [...current.facilityIds, id] }));
  }

  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
      <div><p className="text-xs uppercase tracking-wide text-muted">Quản lý tổ chức</p><h1 className="text-2xl font-semibold text-charcoal">Nhân sự</h1><p className="mt-1 text-sm text-muted">Chỉ còn hai vai trò Admin và Manager. Tài khoản Admin được bảo vệ, không thể chỉnh sửa tại đây.</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => void load()} disabled={busy} className="inline-flex h-10 items-center gap-2 border border-border bg-white px-3 text-sm"><RefreshCw className="h-4 w-4"/>Làm mới</button>{canManageStaff && <button type="button" onClick={openCreate} className="inline-flex h-10 items-center gap-2 bg-navy px-4 text-sm font-medium text-white"><Plus className="h-4 w-4"/>Thêm nhân sự</button>}</div>
    </header>
    {error && !modal && <p role="alert" className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    <section className="overflow-x-auto border border-border bg-white">
      <h2 className="flex items-center gap-2 border-b border-border p-4 font-semibold"><BriefcaseBusiness className="h-4 w-4"/>Danh sách nhân sự ({staff.length})</h2>
      <table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-paper text-xs text-muted"><tr>{['Họ và tên','Email đăng nhập','Chức vụ','Nhà / tòa nhà','Trạng thái','Thao tác'].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{staff.map(item => <tr key={item.id}>
          <td className="px-4 py-3 font-medium text-charcoal">{item.displayName}</td><td className="px-4 py-3">{item.email || '—'}</td><td className="px-4 py-3">{roles.find(role => role.code === item.role)?.name || item.role}</td>
          <td className="px-4 py-3"><div className="flex flex-wrap gap-1.5">{item.facilityIds.map(id => <span key={id} className="inline-flex items-center gap-1 bg-paper px-2 py-1 text-xs"><Building2 className="h-3 w-3"/>{facilities.find(facility => facility.id === id)?.name || id}</span>)}</div></td>
          <td className="px-4 py-3"><span className={item.status === 'active' ? 'text-emerald-700' : item.status === 'revoked' ? 'text-muted' : 'text-amber-700'}>{statusNames[item.status]}</span></td>
          <td className="px-4 py-3 text-right">{canManageStaff && item.role === 'manager' ? <div className="inline-flex flex-wrap justify-end gap-x-3 gap-y-1"><button type="button" onClick={() => openEdit(item)} className="inline-flex items-center gap-1 text-navy"><Pencil className="h-3.5 w-3.5"/>Sửa</button>{item.status === 'active' ? <button type="button" onClick={() => void updateStatus(item, 'suspended')} className="text-amber-700">Đình chỉ</button> : item.status === 'revoked' || item.status === 'suspended' ? <button type="button" onClick={() => void updateStatus(item, 'active')} className="text-emerald-700">Kích hoạt</button> : <button type="button" onClick={() => void remove(item)} className="text-rose-700">Thu hồi</button>}{item.status !== 'revoked' && <button type="button" onClick={() => void remove(item)} className="inline-flex items-center gap-1 text-rose-700"><Trash2 className="h-3.5 w-3.5"/>Xóa</button>}</div> : item.role === 'landlord' ? <span className="text-xs text-muted">Tài khoản Admin</span> : <span className="text-xs text-muted">Chỉ xem</span>}</td>
        </tr>)}</tbody></table>
      {!staff.length && !busy && <div className="p-10 text-center"><UserPlus className="mx-auto h-6 w-6 text-muted"/><p className="mt-2 text-sm font-medium text-charcoal">Chưa có nhân sự trong tổ chức</p><p className="mt-1 text-xs text-muted">Thêm nhân sự và phân công ít nhất một nhà/tòa nhà để bắt đầu.</p></div>}
      {busy && !staff.length && <TableSkeleton columns={6} rows={4}/>}
    </section>

    {modal && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setModal(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="staff-form-title" className="my-auto w-full max-w-2xl border border-border bg-white p-5 shadow-xl">
        <div className="mb-5 flex items-start justify-between"><div><h2 id="staff-form-title" className="text-lg font-semibold text-charcoal">{modal === 'create' ? 'Thêm nhân sự' : 'Sửa nhân sự'}</h2><p className="mt-1 text-xs text-muted">Chọn chức vụ và phạm vi nhà/tòa nhà người này phụ trách.</p></div><button type="button" onClick={() => setModal(null)} aria-label="Đóng" className="p-1 text-muted"><X className="h-4 w-4"/></button></div>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Họ và tên<input required minLength={2} maxLength={120} value={form.displayName} onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))} placeholder="Nguyễn Văn An" className="mt-1 h-10 w-full border border-border px-3"/></label>
          {modal === 'create' ? <label className="text-sm">Email đăng nhập<input required type="email" maxLength={254} value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} placeholder="an@email.com" className="mt-1 h-10 w-full border border-border px-3"/></label> : <label className="text-sm">Email đăng nhập<input readOnly value={form.email} className="mt-1 h-10 w-full border border-border bg-paper px-3 text-muted"/></label>}
          {modal === 'create' && <label className="text-sm">Mật khẩu khởi tạo<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={form.password} onChange={event => setForm(current => ({ ...current, password: event.target.value }))} placeholder="Bắt buộc nếu tạo tài khoản mới" className="mt-1 h-10 w-full border border-border px-3"/><span className="mt-1 block text-xs text-muted">Nếu email đã có tài khoản, hệ thống gửi lời mời và giữ nguyên mật khẩu.</span></label>}
          <label className="text-sm">Chức vụ<select required value={form.roleCode} onChange={event => setForm(current => ({ ...current, roleCode: event.target.value }))} className="mt-1 h-10 w-full border border-border bg-white px-3">{roles.map(role => <option key={role.code} value={role.code} disabled={role.assignable === false}>{role.name}{role.assignable === false ? ' · Tài khoản hệ thống' : ''}</option>)}</select></label>
          <fieldset className="sm:col-span-2"><legend className="text-sm">Phạm vi nhà / tòa nhà</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{facilities.map(facility => <label key={facility.id} className="flex items-center gap-2 border border-border p-3 text-sm"><input type="checkbox" checked={form.facilityIds.includes(facility.id)} onChange={() => toggleFacility(facility.id)} className="accent-navy"/><span>{facility.name}</span><span className="ml-auto text-xs text-muted">{facility.code}</span></label>)}</div>{!facilities.length && <p className="mt-2 text-xs text-rose-700">Tổ chức chưa có nhà/tòa nhà đang hoạt động để phân công nhân sự.</p>}</fieldset>
          {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setModal(null)} className="h-10 border border-border px-4">Hủy</button><button disabled={busy || !facilities.length} className="h-10 bg-navy px-4 font-medium text-white disabled:opacity-60">{busy ? 'Đang lưu…' : modal === 'create' ? 'Tạo hoặc gửi lời mời' : 'Lưu nhân sự'}</button></div>
        </form>
      </section>
    </div>}
  </div>;
}
