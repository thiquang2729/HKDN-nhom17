'use client';

import { useEffect, useState } from 'react';
import { GalleryVerticalEnd } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import loginBuildingImg from '@/assets/login-building.jpg';
import { LoginForm } from '@/components/login-form';
import Link from '@/ported/compat/link';
import { spaPath } from '@/ported/compat/navigation';
import { api, ApiError, message } from '../../lib/api';
import { portalEntryDestination } from '../../lib/portal-entry';
import { parsePortal, type Portal } from '../../lib/portal-navigation';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [portal, setPortal] = useState<Portal | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const selected = parsePortal(
      params.has('portal') ? params.get('portal') : sessionStorage.getItem('hkdn.portal'),
    );
    setPortal(selected);
    if (selected) sessionStorage.setItem('hkdn.portal', selected);
    else sessionStorage.removeItem('hkdn.portal');
    if (sessionStorage.getItem('hkdn.verified') === 'yes') {
      setSuccess('Email đã được xác minh. Bạn có thể đăng nhập.');
      sessionStorage.removeItem('hkdn.verified');
      setEmail(sessionStorage.getItem('hkdn.pendingEmail') || '');
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await api('/auth/sessions', 'POST', { login: email.trim().toLowerCase(), password });
      setPassword('');
      localStorage.removeItem('hkdn_tenant_id');
      const destination = await portalEntryDestination(portal);
      sessionStorage.removeItem('hkdn.portal');
      navigate(spaPath(destination), { replace: true });
    } catch (cause) {
      setError(
        message(cause) +
          (cause instanceof ApiError && cause.retryAfter
            ? ` Thử lại sau ${cause.retryAfter} giây.`
            : ''),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link
            href="/dang-nhap"
            className="flex items-center gap-2 font-medium text-foreground"
            aria-label="HKDN — Đăng nhập"
          >
            <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GalleryVerticalEnd className="size-4" aria-hidden="true" />
            </div>
            <span>HKDN</span>
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <LoginForm
              email={email}
              password={password}
              busy={busy}
              error={error}
              success={success}
              onEmailChange={setEmail}
              onPasswordChange={setPassword}
              onSubmit={submit}
            />
          </div>
        </div>
      </div>

      <div className="relative hidden bg-muted lg:block">
        <img
          src={loginBuildingImg}
          alt="Tòa nhà căn hộ HKDN"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    </div>
  );
}
