'use client';

import { useEffect, useState } from 'react';
import { AuthShell, Feedback } from '../../components/auth-ui';
import { ApiError, loadSession, message } from '../../lib/api';
import { authPath, parsePortal, portalDestination } from '../../lib/portal-navigation';

export default function PortalEntry() {
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const portal = parsePortal(new URLSearchParams(window.location.search).get('portal'));
    async function enter() {
      try {
        await loadSession();
        if (alive) window.location.replace(portalDestination(portal));
      } catch (error) {
        if (!alive) return;
        if (error instanceof ApiError && error.status === 401) {
          window.location.replace(authPath('/dang-nhap', portal));
        } else setError(message(error));
      }
    }
    void enter();
    return () => { alive = false; };
  }, [attempt]);
  return (
    <AuthShell title="Truy cập HKDN" subtitle="Đang kiểm tra phiên đăng nhập để mở cổng của bạn." icon="building">
      <Feedback error={error} />
      {error ? <button className="primary" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Thử kết nối lại</button>
        : <p role="status" className="quiet-note">Đang kiểm tra phiên đăng nhập…</p>}
    </AuthShell>
  );
}
