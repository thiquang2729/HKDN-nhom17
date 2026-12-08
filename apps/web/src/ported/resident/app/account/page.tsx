'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Camera,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Shield,
  User,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { uploadFileApi } from '@/lib/files-api';
import Link from '@/ported/compat/link';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import {
  fetchResidentDashboard,
  type ResidentDashboard,
} from '@/ported/resident/lib/resident-dashboard';
import {
  api,
  loadSession,
  message,
  type SessionUser,
} from '@/ported/web/lib/api';

const roleNames: Record<string, string> = {
  landlord: 'Chủ nhà',
  manager: 'Quản lý tòa nhà',
  accountant: 'Kế toán',
  technician: 'Nhân viên kỹ thuật',
  security: 'Nhân viên bảo vệ',
  staff: 'Nhân viên',
  resident: 'Cư dân',
};

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase() || 'H'
  );
}

function dateLabel(value?: string): string {
  if (!value) return 'Chưa có thông tin';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? 'Chưa có thông tin'
    : d.toLocaleDateString('vi-VN');
}

async function prepareAvatarBlob(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Hãy chọn một tệp ảnh.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Ảnh gốc không được lớn hơn 8 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không thể đọc ảnh này.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) =>
          value ? resolve(value) : reject(new Error('Không thể xử lý ảnh.')),
        'image/jpeg',
        0.85,
      ),
    );
  } finally {
    bitmap.close();
  }
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className="pr-9"
        />
        <button
          type="button"
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}

function ResidentAccountContent() {
  const portalUser = usePortalSession();
  const fileInput = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [residency, setResidency] = useState<ResidentDashboard | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingAvatar, setPendingAvatar] = useState<{
    blob: Blob;
    previewUrl: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    void loadSession()
      .then((result) => {
        if (!alive) return;
        setUser(result.data);
        setDisplayName(result.data.displayName);
        setAvatarUrl(result.data.avatarUrl || null);
      })
      .catch((cause) => {
        if (alive) setError(message(cause));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    void fetchResidentDashboard(portalUser, controller.signal)
      .then((data) => {
        if (alive && !controller.signal.aborted) setResidency(data);
      })
      .catch(() => {
        // optional residency info
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [portalUser]);

  async function pickAvatar(file?: File) {
    if (!file || saving) return;
    setError('');
    try {
      const avatarBlob = await prepareAvatarBlob(file);
      const previewUrl = URL.createObjectURL(avatarBlob);
      setPendingAvatar((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { blob: avatarBlob, previewUrl };
      });
    } catch (cause) {
      setError(message(cause));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function cancelPendingAvatar() {
    setPendingAvatar((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }

  async function confirmUploadAvatar() {
    if (!pendingAvatar || saving) return;
    setError('');
    setSaving(true);
    try {
      const uploaded = await uploadFileApi(pendingAvatar.blob, 'avatar', {
        fileName: 'avatar.jpg',
      });
      const result = await api<{ data: SessionUser }>('/me/profile', 'PATCH', {
        avatarFileId: uploaded.id,
      });
      setUser(result.data);
      setAvatarUrl(result.data.avatarUrl || uploaded.url);
      URL.revokeObjectURL(pendingAvatar.previewUrl);
      setPendingAvatar(null);
      toast.add({ title: 'Đã cập nhật ảnh đại diện', type: 'success' });
    } catch (cause) {
      setError(message(cause));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const nextName = displayName.trim();
    if (!user || saving) return;
    if (nextName === user.displayName) return;
    setError('');
    if (nextName.length < 2 || nextName.length > 120) {
      setError('Họ và tên cần có từ 2 đến 120 ký tự.');
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ data: SessionUser }>('/me/profile', 'PATCH', {
        displayName: nextName,
      });
      setUser(result.data);
      setDisplayName(result.data.displayName);
      toast.add({ title: 'Đã cập nhật họ và tên', type: 'success' });
    } catch (cause) {
      setError(message(cause));
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (changingPassword) return;
    setPasswordError('');
    if (newPassword.length < 12) {
      setPasswordError('Mật khẩu mới cần ít nhất 12 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận chưa trùng khớp.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }
    setChangingPassword(true);
    try {
      await api('/me/password', 'POST', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.add({ title: 'Đã thay đổi mật khẩu', type: 'success' });
    } catch (cause) {
      setPasswordError(message(cause));
    } finally {
      setChangingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-lg space-y-3 pb-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg space-y-3 pb-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    );
  }

  const roles = user.memberships.length
    ? Array.from(
        new Set(
          user.memberships.map((m) => roleNames[m.role] || m.role),
        ),
      )
    : ['Cư dân'];

  return (
    <div className="mx-auto max-w-lg space-y-4 pb-4 lg:grid lg:max-w-4xl lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-4 lg:col-span-6">
      {/* Thẻ hồ sơ & ảnh đại diện */}
      <Card className="gap-4 rounded-xl border p-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="relative h-16 w-16 shrink-0">
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-primary text-lg font-semibold text-primary-foreground shadow-xs">
              {pendingAvatar?.previewUrl ?? avatarUrl ? (
                <img
                  src={pendingAvatar?.previewUrl ?? avatarUrl ?? ''}
                  alt={`Ảnh đại diện của ${user.displayName}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initials(displayName || user.displayName)}</span>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void pickAvatar(e.target.files?.[0])}
            />
            <button
              type="button"
              aria-label="Đổi ảnh đại diện"
              onClick={() => fileInput.current?.click()}
              className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-base font-semibold text-foreground">
              {user.displayName}
            </p>
            <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{user.email || 'Chưa cập nhật email'}</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {roles.map((r) => (
                <Badge key={r} variant="secondary" className="text-[10px]">
                  {r}
                </Badge>
              ))}
              <Badge variant="outline" className="text-[10px]">
                {user.status === 'active' ? 'Đang hoạt động' : user.status}
              </Badge>
            </div>
          </div>
        </div>

        {pendingAvatar && (
          <div className="flex items-center gap-2 border-t border-border pt-3">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              isDisabled={saving}
              onClick={() => void confirmUploadAvatar()}
            >
              {saving && <Spinner data-icon="inline-start" />}
              Lưu ảnh đại diện
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              isDisabled={saving}
              onClick={cancelPendingAvatar}
            >
              Hủy
            </Button>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </Card>

      {/* Thông tin cá nhân */}
      <Card className="gap-3.5 rounded-xl border p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Thông tin cá nhân
          </h2>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => void handleSaveProfile(e)}
        >
          <div className="space-y-1.5">
            <label
              htmlFor="resident-display-name"
              className="block text-xs font-medium text-foreground"
            >
              Họ và tên
            </label>
            <Input
              id="resident-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              minLength={2}
              maxLength={120}
              disabled={saving}
            />
          </div>
          <Button
            type="submit"
            size="sm"
            className="w-full"
            isDisabled={saving || displayName.trim() === user.displayName}
          >
            {saving && <Spinner data-icon="inline-start" />}
            Lưu thay đổi
          </Button>
        </form>

        <Separator />
        <dl className="space-y-2 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Xác minh email</dt>
            <dd className="font-medium text-foreground tabular-nums">
              {user.emailVerifiedAt
                ? `Đã xác minh · ${dateLabel(user.emailVerifiedAt)}`
                : 'Chưa xác minh'}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Ngày tạo tài khoản</dt>
            <dd className="font-medium text-foreground tabular-nums">
              {dateLabel(user.createdAt)}
            </dd>
          </div>
        </dl>
      </Card>

      {/* Hồ sơ cư trú (chỉ xem theo phân quyền R01) */}
      {residency && (
        <Card className="gap-3 rounded-xl border p-4 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Building2 className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              Hồ sơ cư trú
            </h2>
          </div>
          <dl className="divide-y divide-border text-xs">
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted-foreground">Trạng thái cư trú</dt>
              <dd className="font-medium text-foreground">
                {residency.residentStatus === 'active'
                  ? 'Đang cư trú'
                  : residency.residentStatus}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted-foreground">Cơ sở</dt>
              <dd className="text-right font-medium text-foreground">
                {residency.facilityName ?? '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted-foreground">Phòng đang thuê</dt>
              <dd className="font-medium text-foreground">
                {residency.roomCode
                  ? `Phòng ${residency.roomCode} · ${residency.floorName ?? ''}`
                  : 'Chưa xếp phòng'}
              </dd>
            </div>
            {residency.contractNumber && (
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-muted-foreground">Hợp đồng hiện hành</dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {residency.contractNumber}
                </dd>
              </div>
            )}
          </dl>
        </Card>
      )}
      </div>

      <div className="space-y-4 lg:col-span-6">
      {/* Đổi mật khẩu */}
      <Card className="gap-3.5 rounded-xl border p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Đổi mật khẩu
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Mật khẩu mới cần có ít nhất 12 ký tự.
        </p>
        <form
          className="space-y-3"
          onSubmit={(e) => void handleChangePassword(e)}
        >
          {passwordError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{passwordError}</AlertDescription>
            </Alert>
          )}
          <PasswordInput
            id="resident-current-password"
            label="Mật khẩu hiện tại"
            value={currentPassword}
            onChange={setCurrentPassword}
            placeholder="Nhập mật khẩu hiện tại"
            autoComplete="current-password"
            disabled={changingPassword}
          />
          <PasswordInput
            id="resident-new-password"
            label="Mật khẩu mới"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="Tạo mật khẩu mới (≥ 12 ký tự)"
            autoComplete="new-password"
            disabled={changingPassword}
          />
          <PasswordInput
            id="resident-confirm-password"
            label="Xác nhận mật khẩu mới"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Nhập lại mật khẩu mới"
            autoComplete="new-password"
            disabled={changingPassword}
          />
          <Button
            type="submit"
            size="sm"
            className="w-full"
            isDisabled={
              changingPassword ||
              !currentPassword ||
              !newPassword ||
              !confirmPassword
            }
          >
            {changingPassword && <Spinner data-icon="inline-start" />}
            {changingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </Button>
        </form>
      </Card>

      {/* Đăng xuất */}
      <Link
        href="/dang-xuat?portal=resident"
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-card text-sm font-medium text-destructive transition-colors hover:bg-destructive/5"
      >
        <LogOut className="h-4 w-4" />
        Đăng xuất
      </Link>
      </div>
    </div>
  );
}

export default function ResidentAccountPage() {
  return <ResidentAccountContent />;
}
