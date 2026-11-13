'use client';

import Link from '@/ported/compat/link';
import { useRouter } from '@/ported/compat/navigation';
import { useState } from 'react';
import { AuthShell, PasswordField, Feedback, SubmitButton } from '../../components/auth-ui';
import { api, ApiError, message, rememberEmail } from '../../lib/api';

export default function RegisterBuildingOwner() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [facilityAddress, setFacilityAddress] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const passwordError = submitted && password.length < 12 ? 'Mật khẩu cần ít nhất 12 ký tự.' : '';
  const confirmError = submitted && confirm !== password ? 'Mật khẩu xác nhận chưa trùng khớp.' : '';

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSubmitted(true); setError('');
    if (password.length < 12 || password !== confirm) return;
    setBusy(true);
    try {
      const normalized = email.trim().toLowerCase();
      await api('/auth/registrations', 'POST', {
        displayName: name.trim(), organizationName: organizationName.trim(), facilityAddress: facilityAddress.trim(), email: normalized, password,
      });
      rememberEmail(normalized);
      router.push('/xac-thuc');
    } catch (e) {
      setError(message(e) + (e instanceof ApiError && e.retryAfter ? ` Thử lại sau ${e.retryAfter} giây.` : ''));
    } finally { setBusy(false); }
  }

  return <AuthShell title="Đăng ký chủ tòa nhà" subtitle="Tạo tài khoản chủ nhà và tổ chức quản lý tòa nhà. Sau khi xác minh email, bạn có thể thêm quản lý, nhân viên và cư dân." icon="building">
    <form onSubmit={submit}>
      <Feedback error={error}/>
      <div className="field"><label htmlFor="name">Họ và tên chủ nhà <span>*</span></label><input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="Nguyễn Văn An" autoComplete="name" minLength={2} maxLength={120} required/></div>
      <div className="field"><label htmlFor="organization">Tên tòa nhà hoặc tổ chức <span>*</span></label><input id="organization" value={organizationName} onChange={e => setOrganizationName(e.target.value)} placeholder="HKDN Living" minLength={2} maxLength={160} required/><p className="field-hint">Tổ chức này sẽ được tạo sau khi xác minh email.</p></div>
      <div className="field"><label htmlFor="address">Địa chỉ tòa nhà <span>*</span></label><input id="address" value={facilityAddress} onChange={e => setFacilityAddress(e.target.value)} placeholder="Số nhà, đường, phường, quận, tỉnh/thành" minLength={5} maxLength={500} required/></div>
      <div className="field"><label htmlFor="email">Email đăng nhập <span>*</span></label><input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="chu.toa@gmail.com" autoComplete="email" maxLength={254} required/><p className="field-hint">Mã xác thực 6 số sẽ được gửi đến email này.</p></div>
      <PasswordField id="password" label="Mật khẩu" value={password} onChange={setPassword} autoComplete="new-password" error={passwordError}/>
      <p className="password-hint">Sử dụng ít nhất 12 ký tự.</p>
      <PasswordField id="confirm" label="Xác nhận mật khẩu" value={confirm} onChange={setConfirm} autoComplete="new-password" error={confirmError}/>
      <SubmitButton busy={busy}>Tạo tài khoản chủ nhà</SubmitButton>
      <p className="alternate">Đã có tài khoản? <Link href="/dang-nhap">Đăng nhập</Link></p>
    </form>
  </AuthShell>;
}
