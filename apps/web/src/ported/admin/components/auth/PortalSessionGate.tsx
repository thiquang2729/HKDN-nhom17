'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { spaPath } from '@/ported/compat/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchWithSessionRefresh, refreshPortalSession } from '@/features/admin/lib/tenant-context';
import { authWebUrl, classifySession, handoffBlocked, type PortalUser } from '../../lib/portal-auth';

const SessionContext = createContext<PortalUser | null>(null);
export function usePortalSession() {
  const user = useContext(SessionContext);
  if (!user) throw new Error('PortalSessionGate is required.');
  return user;
}

export function useOptionalPortalSession() {
  return useContext(SessionContext);
}

type State = { kind: 'loading' } | { kind: 'error'; message: string } |
  { kind: 'allowed' | 'pending' | 'denied'; user: PortalUser };
const redirectKey = 'hkdn.admin.authRedirect';

export function LogoutLink() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  return <div>
    <button type="button" onClick={() => {
      try { navigate(spaPath(authWebUrl('dang-xuat'))); }
      catch (error) { setError(error instanceof Error ? error.message : 'Không thể mở trang đăng xuất.'); }
    }} className="min-h-11 px-2 text-sm text-charcoal hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy rounded-sm">Đăng xuất</button>
    {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
  </div>;
}

export function PortalSessionGate({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    let navigating = false;
    async function check() {
      if (checking || navigating || controller.signal.aborted) return;
      checking = true;
      try {
        const response = await fetchWithSessionRefresh('/api/v1/me', {
          credentials: 'same-origin', cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setState({ kind: 'loading' });
          if (handoffBlocked(sessionStorage.getItem(redirectKey), Date.now())) {
            sessionStorage.setItem(redirectKey, 'blocked');
            throw new Error('Không nhận được phiên đăng nhập. Hãy dùng cùng địa chỉ localhost cho các cổng; nếu vẫn lỗi, liên hệ quản trị viên.');
          }
          const destination = authWebUrl('truy-cap');
          sessionStorage.setItem(redirectKey, String(Date.now()));
          navigating = true;
          navigate(spaPath(destination), { replace: true });
          return;
        }
        if (!response.ok) throw new Error('Không thể kiểm tra phiên đăng nhập. Vui lòng thử kết nối lại.');
        const access = classifySession(await response.json());
        if (controller.signal.aborted) return;
        if (access.kind === 'invalid') throw new Error('Thông tin phiên đăng nhập không hợp lệ. Vui lòng thử lại.');
        sessionStorage.removeItem(redirectKey);
        setState(access);
      } catch (error) {
        if (!controller.signal.aborted) setState({ kind: 'error', message: error instanceof Error ? error.message : 'Không kết nối được máy chủ.' });
      } finally { checking = false; }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    void check();
    const timer = window.setInterval(onVisible, 60000);
    const keepAliveTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshPortalSession(true);
      }
    }, 12 * 60_000);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => {
      controller.abort(); window.clearInterval(timer); window.clearInterval(keepAliveTimer);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [attempt, navigate]);

  if (state.kind === 'allowed') return <SessionContext.Provider value={state.user}>{children}</SessionContext.Provider>;
  const title = state.kind === 'loading' ? 'Đang kiểm tra tài khoản' : state.kind === 'pending' ? 'Tài khoản chưa được gán quyền' : state.kind === 'denied' ? 'Không có quyền quản trị' : 'Không thể kiểm tra phiên';
  return <main className="min-h-screen bg-paper flex items-center justify-center p-4">
    <section className="w-full max-w-md bg-white border border-border rounded-sm p-6 space-y-4" aria-busy={state.kind === 'loading'}>
      <h1 className="text-lg font-semibold text-navy">{title}</h1>
      {state.kind === 'loading' ? <div role="status" className="space-y-3"><Skeleton className="h-4 w-4/5"/><Skeleton className="h-4 w-2/3"/><Skeleton className="h-10 w-full"/></div> : <>
        <p role={state.kind === 'error' ? 'alert' : 'status'} className="text-sm text-charcoal leading-relaxed">
          {state.kind === 'error' ? state.message : `${state.user.displayName}, vui lòng liên hệ chủ nhà hoặc quản trị viên để được gán vai trò quản lý/vận hành đang hoạt động.`}
        </p>
        <button type="button" onClick={() => {
          sessionStorage.removeItem(redirectKey); setState({ kind: 'loading' }); setAttempt(value => value + 1);
        }} className="min-h-11 w-full bg-navy text-white rounded-sm px-4 text-sm font-medium hover:bg-navy-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">Kiểm tra lại quyền truy cập</button>
        <LogoutLink />
      </>}
    </section>
  </main>;
}
