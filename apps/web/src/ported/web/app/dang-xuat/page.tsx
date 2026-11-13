'use client';

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { AuthShell, Feedback } from '../../components/auth-ui';
import { api, message } from '../../lib/api';
import { parsePortal } from '../../lib/portal-navigation';

export default function Logout() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const startedAttempt = useRef(-1);

  useEffect(() => {
    if (startedAttempt.current === attempt) return;
    startedAttempt.current = attempt;
    const portal = parsePortal(new URLSearchParams(window.location.search).get('portal'));
    if (portal) sessionStorage.setItem('hkdn.portal', portal);
    setBusy(true);
    setError('');
    void api('/auth/sessions', 'DELETE').then(() => {
      localStorage.removeItem('hkdn_tenant_id');
      navigate('/dang-nhap', { replace: true });
    }).catch(cause => {
      setError(message(cause));
      setBusy(false);
    });
  }, [attempt, navigate]);

  return <AuthShell title="Đăng nhập" subtitle="Dùng tài khoản chủ tòa nhà hoặc tài khoản do tổ chức cấp để đăng nhập." icon="building">
    <Feedback error={error} />
    {busy ? <div role="status" aria-label="Đang đăng xuất" className="space-y-3"><Skeleton className="h-4 w-2/3"/><Skeleton className="h-10 w-full"/></div>
      : <button className="primary" onClick={() => setAttempt(value => value + 1)}>Thử đăng xuất lại</button>}
  </AuthShell>;
}
