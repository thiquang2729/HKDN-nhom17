'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { AuthShell, PasswordField, Feedback, SubmitButton } from '../../components/auth-ui';
import { api, ApiError, message } from '../../lib/api';
import { parsePortal, portalDestination, type Portal } from '../../lib/portal-navigation';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [portal, setPortal] = useState<Portal | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const selected = parsePortal(params.has('portal') ? params.get('portal') : sessionStorage.getItem('hkdn.portal'));
    setPortal(selected);
    if (selected) sessionStorage.setItem('hkdn.portal', selected);
    else sessionStorage.removeItem('hkdn.portal');
    if (sessionStorage.getItem('hkdn.verified') === 'yes') {
      setSuccess('Email đã được xác minh. Bạn có thể đăng nhập.');
      sessionStorage.removeItem('hkdn.verified');
      setEmail(sessionStorage.getItem('hkdn.pendingEmail') || '');
    }
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(''); setBusy(true);
    try {
      await api('/auth/sessions', 'POST', { login: email.trim().toLowerCase(), password });
      setPassword('');
      sessionStorage.removeItem('hkdn.portal');
      if (portal) window.location.replace(portalDestination(portal));
      else router.replace('/tai-khoan');
    } catch (error) {
      setError(message(error) + (error instanceof ApiError && error.retryAfter ? ` Thử lại sau ${error.retryAfter} giây.` : ''));
    } finally { setBusy(false); }
  }
  return (
    <AuthShell title={portal === 'admin' ? 'Đăng nhập quản trị' : portal === 'resident' ? 'Đăng nhập cư dân' : 'Đăng nhập'} subtitle="Dùng tài khoản HKDN đã xác minh email để tiếp tục." icon="building">
      <form onSubmit={submit}>
        <Feedback error={error} success={success} />
        <div className="field">
          <label htmlFor="email">Địa chỉ email <span>*</span></label>
          <input id="email" type="email" placeholder="ban@gmail.com" autoComplete="username" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required />
        </div>
        <PasswordField id="password" label="Mật khẩu" value={password} onChange={setPassword} autoComplete="current-password" />
        <SubmitButton busy={busy}>Đăng nhập</SubmitButton>
        <p className="alternate">Chưa có tài khoản? <Link href="/dang-ky">Đăng ký ngay</Link></p>
        <p className="secondary-link"><Link href="/xac-thuc">Tiếp tục xác minh email</Link></p>
      </form>
    </AuthShell>
  );
}
