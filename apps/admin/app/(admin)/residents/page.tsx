'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Pencil, Plus, RefreshCw, Trash2, Users, X } from 'lucide-react';

type Resident = { id: string; displayName: string; email: string | null; phone: string | null; status: 'active' | 'inactive' | 'archived'; roomCode: string | null; startsOn?: string | null; endsOn?: string | null };
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
const AUTH_ORIGIN = process.env.NEXT_PUBLIC_AUTH_WEB_ORIGIN || 'http://localhost:3000';

export default function ResidentsPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Resident | null>(null);
  const [form, setForm] = useState({ displayName: '', email: '', phone: '', password: '', nationalId: '' });

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const tenantId = localStorage.getItem('hkdn_tenant_id');
    if (!tenantId) throw new Error('Chưa chọn tổ chức. Hãy đăng nhập lại hoặc chọn tổ chức.');
    const response = await fetch(API + path, { ...init, credentials: 'include', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantId, ...init.headers } });
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Yêu cầu không thành công.');
    return result;
  }, []);

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try { const result = await request('/me/residents'); setResidents(result?.data ?? []); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tải được danh sách cư dân.'); }
    finally { setBusy(false); }
  }, [request]);
  useEffect(() => { void load(); }, [load]);

  function openCreate() { setEditing(null); setForm({ displayName: '', email: '', phone: '', password: '', nationalId: '' }); setError(''); setModal('create'); }
  function openEdit(resident: Resident) { setEditing(resident); setForm({ displayName: resident.displayName, email: resident.email || '', phone: resident.phone || '', password: '', nationalId: '' }); setError(''); setModal('edit'); }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      if (modal === 'create') {
        await request('/me/residents', { method: 'POST', body: JSON.stringify(form) });
        setNotice('Đã tạo hồ sơ cư dân. Bạn có thể chọn cư dân này khi thêm người ở trong mục Phòng.');
      } else if (editing) {
        await request(`/me/residents/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ displayName: form.displayName, email: form.email, phone: form.phone, ...(form.password ? { password: form.password } : {}) }) });
        setNotice(form.password ? 'Đã cập nhật thông tin và mật khẩu cư dân. Các phiên đăng nhập cũ đã bị kết thúc.' : 'Đã cập nhật thông tin cư dân.');
      }
      setModal(null); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không lưu được hồ sơ cư dân.'); }
    finally { setBusy(false); }
  }

  async function archive(resident: Resident) {
    if (!window.confirm(`Lưu trữ hồ sơ cư dân ${resident.displayName}? Lịch sử hợp đồng và giao dịch sẽ được giữ lại.`)) return;
    setError(''); setNotice('');
    try { await request(`/me/residents/${resident.id}`, { method: 'DELETE' }); setNotice('Đã lưu trữ cư dân và ngừng quyền truy cập.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không lưu trữ được hồ sơ cư dân.'); }
  }

  const active = residents.filter(item => item.status === 'active');
  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
      <div><p className="text-xs uppercase tracking-wide text-muted">Quản lý cư dân</p><h1 className="text-2xl font-semibold text-charcoal">Cư dân</h1><p className="mt-1 text-sm text-muted">Tạo, cập nhật và lưu trữ hồ sơ cư dân; phòng đang ở được lấy từ hợp đồng hiện tại.</p></div>
      <div className="flex flex-wrap gap-2"><Link href={`${AUTH_ORIGIN}/dang-nhap?portal=resident`} className="inline-flex h-10 items-center border border-border bg-white px-3 text-sm text-navy hover:bg-paper">Trang đăng nhập cư dân</Link><button type="button" onClick={() => void load()} disabled={busy} className="inline-flex h-10 items-center gap-2 border border-border bg-white px-3 text-sm"><RefreshCw className="h-4 w-4"/>Làm mới</button><button type="button" onClick={openCreate} className="inline-flex h-10 items-center gap-2 bg-navy px-4 text-sm font-medium text-white"><Plus className="h-4 w-4"/>Thêm cư dân</button></div>
    </header>
    {(error || notice) && <p role={error ? 'alert' : 'status'} className={`border px-4 py-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error || notice}</p>}
    <section className="overflow-x-auto border border-border bg-white">
      <h2 className="flex items-center gap-2 border-b border-border p-4 font-semibold"><Users className="h-4 w-4"/>Danh sách cư dân ({active.length} đang hoạt động · {residents.length} hồ sơ)</h2>
      <table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-paper text-xs text-muted"><tr>{['Họ và tên','Email','Số điện thoại','Phòng đang ở','Trạng thái','Thao tác'].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{residents.map(resident => <tr key={resident.id}>
          <td className="px-4 py-3 font-medium text-charcoal">{resident.displayName}</td><td className="px-4 py-3">{resident.email || '—'}</td><td className="px-4 py-3">{resident.phone || '—'}</td>
          <td className="px-4 py-3">{resident.roomCode ? <span className="font-medium text-navy">{resident.roomCode}</span> : '—'}</td>
          <td className="px-4 py-3"><span className={resident.status === 'active' ? 'text-emerald-700' : 'text-muted'}>{resident.status === 'active' ? 'Đang hoạt động' : resident.status === 'archived' ? 'Đã lưu trữ' : 'Ngừng hoạt động'}</span></td>
          <td className="px-4 py-3 text-right"><div className="inline-flex gap-3"><button type="button" onClick={() => openEdit(resident)} aria-label={`Sửa ${resident.displayName}`} className="inline-flex items-center gap-1 text-navy"><Pencil className="h-3.5 w-3.5"/>Sửa</button>{resident.status !== 'archived' && <button type="button" onClick={() => void archive(resident)} className="inline-flex items-center gap-1 text-rose-700"><Trash2 className="h-3.5 w-3.5"/>Xóa</button>}</div></td>
        </tr>)}</tbody></table>
      {!residents.length && !busy && <p className="p-8 text-center text-sm text-muted">Chưa có hồ sơ cư dân. Thêm cư dân tại đây, hoặc tạo cùng hợp đồng trong mục Phòng.</p>}
      {busy && !residents.length && <p className="p-8 text-center text-sm text-muted">Đang tải danh sách cư dân…</p>}
    </section>

    {modal && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setModal(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="resident-form-title" className="my-auto w-full max-w-xl border border-border bg-white p-5 shadow-xl">
        <div className="mb-5 flex items-start justify-between"><div><h2 id="resident-form-title" className="text-lg font-semibold text-charcoal">{modal === 'create' ? 'Thêm cư dân' : 'Sửa thông tin cư dân'}</h2><p className="mt-1 text-xs text-muted">{modal === 'create' ? 'Tạo hồ sơ và tài khoản cư dân cho tổ chức đang quản lý.' : 'Thông tin CCCD/CMND đã mã hóa không hiển thị và không thay đổi tại đây.'}</p></div><button type="button" onClick={() => setModal(null)} aria-label="Đóng" className="p-1 text-muted"><X className="h-4 w-4"/></button></div>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Họ và tên<input required minLength={2} maxLength={120} value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} className="mt-1 h-10 w-full border border-border px-3"/></label>
          <label className="text-sm">Email đăng nhập<input required type="email" maxLength={254} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="mt-1 h-10 w-full border border-border px-3"/></label>
          <label className="text-sm">Số điện thoại<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="mt-1 h-10 w-full border border-border px-3"/></label>
          <label className="text-sm">{modal === 'create' ? 'Mật khẩu khởi tạo' : 'Mật khẩu mới'}<input required={modal === 'create'} type="password" minLength={12} maxLength={128} autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={modal === 'edit' ? 'Để trống nếu không đổi' : 'Tối thiểu 12 ký tự'} className="mt-1 h-10 w-full border border-border px-3"/>{modal === 'edit' && <span className="mt-1 block text-xs text-muted">Bỏ trống để giữ nguyên mật khẩu hiện tại.</span>}</label>
          {modal === 'create' && <label className="text-sm sm:col-span-2">CCCD/CMND<input required minLength={9} maxLength={15} value={form.nationalId} onChange={e => setForm({ ...form, nationalId: e.target.value })} className="mt-1 h-10 w-full border border-border px-3"/><span className="mt-1 block text-xs text-muted">Mã định danh được mã hóa trước khi lưu. Sau khi tạo, cư dân đăng nhập tại <Link className="underline" href={`${AUTH_ORIGIN}/dang-nhap?portal=resident`}>trang đăng nhập cư dân</Link> bằng email và mật khẩu này.</span></label>}
          {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setModal(null)} className="h-10 border border-border px-4">Hủy</button><button disabled={busy} className="h-10 bg-navy px-4 font-medium text-white disabled:opacity-60">{busy ? 'Đang lưu…' : 'Lưu cư dân'}</button></div>
        </form>
      </section>
    </div>}
  </div>;
}
