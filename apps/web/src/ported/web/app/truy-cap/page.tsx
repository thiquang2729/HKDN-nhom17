'use client';

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { AuthShell, Feedback } from '../../components/auth-ui';
import { ApiError, message } from '../../lib/api';
import { parsePortal } from '../../lib/portal-navigation';
import { portalEntryDestination } from '../../lib/portal-entry';

export default function PortalEntry() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const portal = parsePortal(new URLSearchParams(window.location.search).get('portal'));
    if (portal) sessionStorage.setItem('hkdn.portal', portal);
    async function enter() {
      try {
        const destination = await portalEntryDestination(portal);
        if (alive) { const url = new URL(destination, window.location.origin); navigate(url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : destination, { replace: true }); }
      } catch (error) {
        if (!alive) return;
        if (error instanceof ApiError && error.status === 401) {
          navigate('/dang-nhap', { replace: true });
        } else setError(message(error));
      }
    }
    void enter();
    return () => { alive = false; };
  }, [attempt, navigate]);
  return (
    <AuthShell title="Truy cập HKDN" subtitle="Đang kiểm tra phiên đăng nhập để mở cổng của bạn." icon="building">
      <Feedback error={error} />
      {error ? <button className="primary" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Thử kết nối lại</button>
        : <div role="status" aria-label="Đang kiểm tra phiên đăng nhập" className="space-y-3"><Skeleton className="h-4 w-4/5"/><Skeleton className="h-4 w-2/3"/><Skeleton className="h-10 w-full"/></div>}
    </AuthShell>
  );
}
