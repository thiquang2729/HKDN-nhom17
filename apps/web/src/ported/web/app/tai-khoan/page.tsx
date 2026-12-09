'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from '@/ported/compat/navigation';
import Link from '@/ported/compat/link';
import { Skeleton } from '@/components/ui/skeleton';
import { uploadFileApi } from '@/lib/files-api';
import { AuthShell, Feedback, Icon, PasswordField } from '../../components/auth-ui';
import { api, ApiError, loadSession, message, type SessionUser } from '../../lib/api';

const roleNames: Record<string, string> = {
  landlord: 'Chủ nhà', manager: 'Quản lý tòa nhà', accountant: 'Kế toán',
  technician: 'Nhân viên kỹ thuật', security: 'Nhân viên bảo vệ', staff: 'Nhân viên', resident: 'Cư dân',
};
function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map(part => part[0] || '').join('').toUpperCase() || 'H';
}

function dateLabel(value?: string) {
  if (!value) return 'Chưa có thông tin';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Chưa có thông tin' : date.toLocaleDateString('vi-VN');
}

async function prepareAvatarBlob(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Hãy chọn một tệp ảnh.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Ảnh gốc không được lớn hơn 8 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không thể đọc ảnh này.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error('Không thể xử lý ảnh.'))),
        'image/jpeg',
        0.85,
      ),
    );
    return blob;
  } finally {
    bitmap.close();
  }
}

export default function ProfilePage() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingAvatar, setPendingAvatar] = useState<{ blob: Blob; previewUrl: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [returnPath, setReturnPath] = useState('/admin/rooms');

  useEffect(() => {
    let alive = true;
    const requestedPortal = new URLSearchParams(window.location.search).get('portal');
    if (requestedPortal === 'admin') {
      router.replace('/admin/account');
      return;
    }
    if (requestedPortal === 'resident') setReturnPath('/resident');
    void loadSession().then(result => {
      if (!alive) return;
      setUser(result.data);
      setDisplayName(result.data.displayName);
      setAvatarUrl(result.data.avatarUrl || null);
      if (!requestedPortal && !result.data.memberships.some(member => ['landlord', 'manager', 'staff', 'accountant', 'technician', 'security'].includes(member.role))) {
        setReturnPath('/resident');
      }
    }).catch(cause => {
      if (!alive) return;
      if (cause instanceof ApiError && cause.status === 401) router.replace('/dang-nhap');
      else setError(message(cause));
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [router]);

  async function pickAvatar(file?: File) {
    if (!file || saving) return;
    setError(''); setSuccess('');
    try {
      const avatarBlob = await prepareAvatarBlob(file);
      const previewUrl = URL.createObjectURL(avatarBlob);
      setPendingAvatar((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { blob: avatarBlob, previewUrl };
      });
    } catch (cause) { setError(message(cause)); }
    finally { if (fileInput.current) fileInput.current.value = ''; }
  }

  function cancelPendingAvatar() {
    setPendingAvatar((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }

  async function confirmUploadAvatar() {
    if (!pendingAvatar || saving) return;
    setError(''); setSuccess(''); setSaving(true);
    try {
      const uploaded = await uploadFileApi(pendingAvatar.blob, 'avatar', { fileName: 'avatar.jpg' });
      const result = await api<{ data: SessionUser }>('/me/profile', 'PATCH', { avatarFileId: uploaded.id });
      setUser(result.data);
      setAvatarUrl(result.data.avatarUrl || uploaded.url);
      URL.revokeObjectURL(pendingAvatar.previewUrl);
      setPendingAvatar(null);
      setSuccess('Ảnh đại diện đã được cập nhật.');
    } catch (cause) { setError(message(cause)); }
    finally { setSaving(false); }
  }

  async function saveDisplayName(value: string) {
    const nextName = value.trim();
    if (!user || saving || nextName === user.displayName) return;
    setError(''); setSuccess('');
    if (nextName.length < 2 || nextName.length > 120) {
      setError('Họ và tên cần có từ 2 đến 120 ký tự.');
      setDisplayName(user.displayName);
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ data: SessionUser }>('/me/profile', 'PATCH', { displayName: nextName });
      setUser(result.data);
      setDisplayName(result.data.displayName);
      setSuccess('Họ và tên đã được cập nhật.');
    } catch (cause) {
      setDisplayName(user.displayName);
      setError(message(cause));
    } finally { setSaving(false); }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (changingPassword) return;
    setPasswordError(''); setPasswordSuccess('');
    if (newPassword.length < 12) { setPasswordError('Mật khẩu mới cần ít nhất 12 ký tự.'); return; }
    if (newPassword !== confirmPassword) { setPasswordError('Mật khẩu xác nhận chưa trùng khớp.'); return; }
    if (newPassword === currentPassword) { setPasswordError('Mật khẩu mới phải khác mật khẩu hiện tại.'); return; }
    setChangingPassword(true);
    try {
      await api('/me/password', 'POST', { currentPassword, newPassword });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setPasswordSuccess('Mật khẩu đã được thay đổi.');
    } catch (cause) { setPasswordError(message(cause)); }
    finally { setChangingPassword(false); }
  }

  return <AuthShell title="Hồ sơ cá nhân" subtitle="Thông tin tài khoản và quyền truy cập HKDN của bạn." icon="user" kind="profile-card" hideBrand hideFooter fullHeight backHref={returnPath} backLabel="Quay lại">
    {loading ? <div role="status" aria-label="Đang tải hồ sơ" className="space-y-5"><Skeleton className="h-32 w-full"/><Skeleton className="h-24 w-full"/><Skeleton className="h-44 w-full"/></div> : user && <>
      <Feedback error={error} success={success} />
      <div className="profile-form">
        <section className="profile-avatar-panel" aria-label="Thông tin tài khoản">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar">
              {(pendingAvatar?.previewUrl ?? avatarUrl) ? <img src={pendingAvatar?.previewUrl ?? avatarUrl ?? ''} alt={`Ảnh đại diện của ${displayName || user.displayName}`} />
                : <span>{initials(displayName || user.displayName)}</span>}
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={event => void pickAvatar(event.target.files?.[0])} />
            <button type="button" className="avatar-edit-button" aria-label="Chỉnh sửa ảnh đại diện" onClick={() => fileInput.current?.click()}><Icon type="camera" /></button>
          </div>
          {pendingAvatar && (
            <div className="flex items-center gap-2">
              <button type="button" className="primary" style={{ padding: '6px 14px', fontSize: '13px' }} disabled={saving} onClick={() => void confirmUploadAvatar()}>
                {saving ? 'Đang tải lên…' : 'Tải lên ảnh đại diện'}
              </button>
              <button type="button" className="secondary-link" style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px' }} disabled={saving} onClick={cancelPendingAvatar}>
                Hủy
              </button>
            </div>
          )}
          <div className="profile-summary" aria-label="Thông tin tài khoản">
            <div className="profile-summary-row" role="group" aria-label={`Họ và tên: ${user.displayName}`}><Icon type="user" /><strong>{user.displayName}</strong></div>
            <div className="profile-summary-row" role="group" aria-label={`Email: ${user.email || 'Chưa cập nhật'}`}><Icon type="mail" /><strong>{user.email || 'Chưa cập nhật'}</strong></div>
            <div className="profile-summary-row" role="group" aria-label={`Vai trò: ${user.memberships.length ? Array.from(new Set(user.memberships.map(member => roleNames[member.role] || member.role))).join(', ') : 'Chưa được cấp vai trò'}`}><Icon type="shield" /><strong>{user.memberships.length ? Array.from(new Set(user.memberships.map(member => roleNames[member.role] || member.role))).join(', ') : 'Chưa được cấp vai trò'}</strong></div>
          </div>
        </section>

        <div className="profile-section-title"><Icon type="user" /><h2>Thông tin cá nhân</h2></div>
        <label className="profile-name-field">
          <span>Họ và tên</span>
          <div><input value={displayName} onChange={event => setDisplayName(event.target.value)} onBlur={event => void saveDisplayName(event.currentTarget.value)} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} minLength={2} maxLength={120} placeholder="Nhập họ và tên" aria-label="Họ và tên, tự lưu khi rời ô" disabled={saving} /><Icon type="edit" /></div>
        </label>
      </div>
      <form onSubmit={changePassword} className="password-form">
        <div className="profile-section-title"><Icon type="shield" /><h2>Thay đổi mật khẩu</h2></div>
        <p className="profile-hint">Nhập mật khẩu hiện tại và tạo mật khẩu mới có ít nhất 12 ký tự.</p>
        <Feedback error={passwordError} success={passwordSuccess} />
        <PasswordField id="current-password" label="Mật khẩu hiện tại" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" placeholder="Nhập mật khẩu hiện tại" />
        <PasswordField id="new-password" label="Mật khẩu mới" value={newPassword} onChange={setNewPassword} autoComplete="new-password" placeholder="Tạo mật khẩu mới" />
        <PasswordField id="confirm-new-password" label="Xác nhận mật khẩu mới" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" placeholder="Nhập lại mật khẩu mới" />
        <div className="profile-meta">
          <div><span>Trạng thái tài khoản</span><strong>{user.status === 'active' ? 'Đang hoạt động' : user.status}</strong></div>
          <div><span>Email</span><strong>{user.emailVerifiedAt ? `Đã xác minh · ${dateLabel(user.emailVerifiedAt)}` : 'Chưa xác minh'}</strong></div>
          <div><span>Ngày tạo tài khoản</span><strong>{dateLabel(user.createdAt)}</strong></div>
        </div>
        <button type="submit" className="primary" disabled={changingPassword}>{changingPassword ? 'Đang cập nhật…' : 'Cập nhật'}</button>
        <Link className="logout-account-link" href={returnPath === '/resident' ? '/dang-xuat?portal=resident' : '/dang-xuat?portal=admin'}>Đăng xuất</Link>
      </form>
    </>}
    {!loading && !user && error && <p className="secondary-link"><Link href="/dang-nhap"><Icon type="arrow" /> Đăng nhập lại</Link></p>}
    <style>{`
      .profile-form { display: grid; gap: 20px; text-align: left; }
      .password-form { display: grid; gap: 14px; margin-top: 24px; border-top: 1px solid #e4e9ed; padding-top: 22px; text-align: left; }
      .password-form .profile-hint { margin: -7px 0 0; }
      .password-form .field { margin: 0; }
      .password-form .primary { margin: 0; }
      .logout-account-link { display: flex; align-items: center; justify-content: center; min-height: 42px; border: 1px solid #dce3e8; border-radius: 5px; color: #18364b; font-size: 13px; font-weight: 500; text-decoration: none; }
      .logout-account-link:hover { background: #f5f7f9; text-decoration: none; }
      .profile-avatar-panel { display: flex; align-items: center; gap: 18px; padding: 16px; border: 1px solid #dce3e8; border-radius: 8px; background: #fbfcfd; }
      .profile-avatar-wrap { position: relative; width: 88px; height: 88px; flex: 0 0 88px; }
      .profile-avatar { width: 100%; height: 100%; display: grid; place-items: center; overflow: hidden; border-radius: 50%; background: #18364b; color: white; font-size: 25px; font-weight: 600; }
      .profile-avatar img { width: 100%; height: 100%; object-fit: cover; }
      .avatar-edit-button { position: absolute; right: -3px; bottom: -3px; display: grid; place-items: center; width: 32px; height: 32px; border: 3px solid #fbfcfd; border-radius: 50%; background: #18364b; color: white; cursor: pointer; }
      .avatar-edit-button:hover { background: #244b66; }
      .avatar-edit-button svg, .profile-section-title svg, .profile-name-field svg { width: 16px; height: 16px; flex: 0 0 auto; }
      .profile-summary { display: grid; flex: 1; min-width: 0; gap: 8px; }
      .profile-summary-row { display: flex; align-items: center; gap: 9px; min-width: 0; color: #18364b; }
      .profile-summary-row svg { width: 16px; height: 16px; flex: 0 0 16px; color: #70808d; }
      .profile-summary-row strong { min-width: 0; overflow-wrap: anywhere; color: #172b3a; font-size: 12px; font-weight: 500; }
      .profile-name-field { display: grid; grid-template-columns: 95px minmax(0, 1fr); align-items: center; gap: 10px; margin: 0; color: #6b7b88; font-size: 13px; }
      .profile-name-field > div { position: relative; display: flex; align-items: center; }
      .profile-name-field input { width: 100%; min-height: 40px; box-sizing: border-box; border: 1px solid #dce3e8; border-radius: 4px; padding: 8px 36px 8px 10px; background: white; color: #172b3a; font: inherit; }
      .profile-name-field input:disabled { background: #f5f7f9; }
      .profile-name-field svg { position: absolute; right: 10px; color: #6b7b88; pointer-events: none; }
      .profile-section-title { display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #e4e9ed; padding-bottom: 8px; color: #18364b; }
      .profile-section-title h2 { margin: 0; font-size: 15px; font-weight: 600; }
      .profile-meta { display: grid; gap: 9px; margin-top: 20px; border-radius: 5px; background: #f5f7f9; padding: 12px; }
      .profile-meta div { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; }
      .profile-meta span { color: #6b7b88; }
      .profile-meta strong { color: #273746; text-align: right; font-weight: 500; }
      @media (max-width: 520px) { .profile-avatar-panel { align-items: flex-start; gap: 12px; padding: 12px; } .profile-avatar-wrap { width: 68px; height: 68px; flex-basis: 68px; } .profile-summary-row { gap: 6px; } .profile-summary-row strong { font-size: 11px; } .profile-name-field { grid-template-columns: 75px minmax(0, 1fr); gap: 6px; font-size: 12px; } .profile-meta div { flex-direction: column; gap: 3px; } .profile-meta strong { text-align: left; } }
    `}</style>
  </AuthShell>;
}
