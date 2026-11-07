'use client';

import { useEffect, useState } from 'react';
import { AuthShell, Feedback } from '../../components/auth-ui';
import { api, message } from '../../lib/api';
import { authPath, parsePortal, portalDestination, type Portal } from '../../lib/portal-navigation';

export default function Logout() {
  const [portal, setPortal] = useState<Portal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setPortal(parsePortal(new URLSearchParams(window.location.search).get('portal'))); }, []);
  async function logout() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/auth/sessions', 'DELETE');
      localStorage.removeItem('hkdn_tenant_id');
      window.location.replace(authPath('/dang-nhap', portal));
    } catch (error) { setError(message(error)); setBusy(false); }
  }
  function cancel() {
    try { window.location.replace(portalDestination(portal)); }
    catch (error) { setError(message(error)); }
  }
  return (
    <AuthShell title="Đăng xuất tài khoản" subtitle="Phiên đăng nhập này sẽ kết thúc trên cả cổng quản trị và cư dân." icon="building">
      <Feedback error={error} />
      <button className="primary" onClick={logout} disabled={busy}>{busy ? 'Đang đăng xuất…' : 'Đăng xuất tài khoản'}</button>
      <p className="secondary-link"><button type="button" onClick={cancel} disabled={busy}>Tiếp tục sử dụng HKDN</button></p>
    </AuthShell>
  );
}
