'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AuthShell, Feedback } from '../../components/auth-ui';
import { ApiError, api, loadSession, message } from '../../lib/api';
import { parsePortal, portalDestination, type Portal } from '../../lib/portal-navigation';

type Membership = {
  id: string;
  tenantId: string;
  tenantName?: string;
  role: string;
  status?: string;
};
type TenantContext = { data: { tenantId: string; permissionCodes: string[] } };

const roleNames: Record<string, string> = {
  landlord: 'Chủ nhà', manager: 'Quản lý cơ sở', staff: 'Nhân viên', accountant: 'Kế toán',
  technician: 'Kỹ thuật viên', security: 'Bảo vệ', resident: 'Cư dân',
};
const roleDescriptions: Record<string, string> = {
  landlord: 'Quản lý thành viên và tổ chức theo các quyền được cấp.',
  manager: 'Quản lý hoạt động của các cơ sở được phân công.',
  staff: 'Xem và xử lý công việc được chủ nhà hoặc quản lý giao.',
  accountant: 'Xem và xử lý nghiệp vụ kế toán được phân quyền.',
  technician: 'Xem và xử lý công việc kỹ thuật được giao.',
  security: 'Xem và xử lý công việc an ninh được phân quyền.',
  resident: 'Xem thông tin cá nhân, hợp đồng và dịch vụ được phép.',
};
const permissionNames: Record<string, string> = {
  'organization.read': 'Xem thông tin tổ chức',
  'membership.manage': 'Quản lý thành viên và phân quyền',
};
const adminRoles = new Set(['landlord', 'manager', 'staff', 'accountant', 'technician', 'security']);

export default function ChooseOrganizationPage() {
  const router = useRouter();
  const [items, setItems] = useState<Membership[]>([]);
  const [selected, setSelected] = useState<Membership | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [portal, setPortal] = useState<Portal | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPortal(parsePortal(new URLSearchParams(window.location.search).get('portal')));
    let alive = true;
    (async () => {
      try {
        const session = await loadSession();
        if (!alive) return;
        setItems((session.data.memberships || []).filter((m: Membership) => m.status === 'active'));
      } catch (e) {
        if (alive) {
          if (e instanceof ApiError && e.status === 401) router.replace('/dang-nhap');
          else setError(message(e));
        }
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [router]);

  async function choose(membership: Membership) {
    setBusy(membership.tenantId); setError(''); setSelected(null); setPermissions([]);
    try {
      // The API confirms active membership and returns permissions from the assigned role.
      const result = await api<TenantContext>('/identity/tenant-context', 'POST', { tenantId: membership.tenantId });
      if (result.data.tenantId !== membership.tenantId || !Array.isArray(result.data.permissionCodes)) {
        throw new Error('Máy chủ trả về thông tin quyền không hợp lệ.');
      }
      localStorage.setItem('hkdn_tenant_id', membership.tenantId);
      setSelected(membership);
      setPermissions(result.data.permissionCodes);
    } catch (e) { setError(message(e)); }
    finally { setBusy(''); }
  }

  function enterOrganization() {
    if (!selected) return;
    const assignedPortal: Portal | null = selected.role === 'resident' ? 'resident' : adminRoles.has(selected.role) ? 'admin' : null;
    if (!assignedPortal) { setError('Vai trò này chưa được gán vào cổng nào. Vui lòng liên hệ quản trị viên.'); return; }
    if (portal && portal !== assignedPortal) {
      setError(portal === 'admin'
        ? 'Vai trò trong tổ chức này không được cấp quyền vào cổng quản trị.'
        : 'Vai trò trong tổ chức này không được cấp quyền vào cổng cư dân.');
      return;
    }
    window.location.assign(portalDestination(portal || assignedPortal));
  }

  const roleName = selected ? roleNames[selected.role] || selected.role : '';
  return <AuthShell title="Chọn tổ chức và quyền làm việc" subtitle="Chọn tổ chức bạn được cấp quyền. Vai trò và quyền hạn được xác định bởi quản trị viên." icon="building">
    <Feedback error={error} />
    {loading ? <p role="status" className="quiet-note">Đang tải tổ chức được cấp quyền…</p> : <>
      <div style={{ display: 'grid', gap: 12 }}>
        {items.map(m => <button key={m.id} type="button" className="primary" style={{ marginTop: 0, display: 'block', textAlign: 'left', opacity: busy && busy !== m.tenantId ? 0.65 : 1 }} onClick={() => void choose(m)} disabled={!!busy}>
          <strong>{m.tenantName || m.tenantId}</strong><br />
          <small>{roleNames[m.role] || m.role} · Đang hoạt động{busy === m.tenantId ? ' · Đang xác thực quyền…' : ''}</small>
        </button>)}
      </div>
      {!items.length && !error && <div className="quiet-note">Chưa có tổ chức nào được cấp quyền. Nếu bạn có lời mời đang chờ, hãy vào tài khoản để chấp nhận trước.<p><Link href="/tai-khoan">Mở tài khoản</Link></p></div>}
      {selected && <section className="quiet-note" aria-live="polite" style={{ marginTop: 16 }}>
        <strong>Quyền trong {selected.tenantName || selected.tenantId}</strong>
        <p style={{ margin: '8px 0 4px' }}>{roleName}</p>
        <p style={{ marginTop: 0 }}>{roleDescriptions[selected.role] || 'Quyền truy cập theo cấu hình của tổ chức.'}</p>
        {permissions.length ? <ul>{permissions.map(code => <li key={code}>{permissionNames[code] || code}</li>)}</ul> : <p>Vai trò này hiện chưa có quyền chi tiết nào được cấp.</p>}
        <button type="button" className="primary" onClick={enterOrganization}>Tiếp tục với vai trò {roleName}</button>
      </section>}
    </>}
    <p className="alternate"><Link href="/tai-khoan">Quay lại tài khoản</Link></p>
  </AuthShell>;
}
