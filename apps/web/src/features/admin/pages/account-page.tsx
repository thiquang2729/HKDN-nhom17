import * as React from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { uploadFileApi } from '@/lib/files-api';
import {
  api,
  ApiError,
  loadSession,
  message,
  type SessionUser,
} from '@/ported/web/lib/api';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên',
  landlord: 'Chủ nhà',
  manager: 'Quản lý tòa nhà',
  resident: 'Cư dân',
};

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase() || 'AD'
  );
}

function formatDate(value?: string): string {
  if (!value) return 'Chưa có thông tin';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Chưa có thông tin'
    : date.toLocaleDateString('vi-VN');
}

async function prepareAvatarBlob(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh.');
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
    if (!context) throw new Error('Trình duyệt không thể xử lý ảnh này.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error('Không thể xử lý ảnh.')),
        'image/jpeg',
        0.85,
      ),
    );
  } finally {
    bitmap.close();
  }
}

export function AccountPage() {
  const navigate = useNavigate();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState('');

  const [displayName, setDisplayName] = React.useState('');
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [pendingAvatar, setPendingAvatar] = React.useState<{
    blob: Blob;
    previewUrl: string;
  } | null>(null);
  const [savingAvatar, setSavingAvatar] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showCurrentPw, setShowCurrentPw] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);
  const [showConfirmPw, setShowConfirmPw] = React.useState(false);
  const [changingPassword, setChangingPassword] = React.useState(false);
  const [passwordError, setPasswordError] = React.useState('');

  React.useEffect(() => {
    let alive = true;
    void loadSession()
      .then((result) => {
        if (!alive) return;
        setUser(result.data);
        setDisplayName(result.data.displayName);
        setAvatarUrl(result.data.avatarUrl || null);
      })
      .catch((cause) => {
        if (!alive) return;
        if (cause instanceof ApiError && cause.status === 401) {
          navigate('/dang-nhap', { replace: true });
        } else {
          setLoadError(message(cause));
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [navigate]);

  React.useEffect(() => {
    return () => {
      if (pendingAvatar?.previewUrl) {
        URL.revokeObjectURL(pendingAvatar.previewUrl);
      }
    };
  }, [pendingAvatar]);

  async function handlePickAvatar(file?: File) {
    if (!file || savingAvatar) return;
    try {
      const blob = await prepareAvatarBlob(file);
      const previewUrl = URL.createObjectURL(blob);
      setPendingAvatar((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { blob, previewUrl };
      });
    } catch (cause) {
      toast.add({
        type: 'error',
        title: 'Không thể chọn ảnh',
        description: message(cause),
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleCancelAvatar() {
    setPendingAvatar((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }

  async function handleConfirmAvatar() {
    if (!pendingAvatar || savingAvatar) return;
    setSavingAvatar(true);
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
      toast.add({ type: 'success', title: 'Đã cập nhật ảnh đại diện.' });
    } catch (cause) {
      toast.add({
        type: 'error',
        title: 'Không thể cập nhật ảnh đại diện',
        description: message(cause),
      });
    } finally {
      setSavingAvatar(false);
    }
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || savingProfile) return;
    const nextName = displayName.trim();
    if (nextName.length < 2 || nextName.length > 120) {
      toast.add({
        type: 'error',
        title: 'Họ và tên cần có từ 2 đến 120 ký tự.',
      });
      return;
    }
    if (nextName === user.displayName) return;

    setSavingProfile(true);
    try {
      const result = await api<{ data: SessionUser }>('/me/profile', 'PATCH', {
        displayName: nextName,
      });
      setUser(result.data);
      setDisplayName(result.data.displayName);
      toast.add({ type: 'success', title: 'Đã cập nhật họ và tên.' });
    } catch (cause) {
      toast.add({
        type: 'error',
        title: 'Không thể cập nhật thông tin',
        description: message(cause),
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changingPassword) return;
    setPasswordError('');

    if (newPassword.length < 12) {
      setPasswordError('Mật khẩu mới cần có ít nhất 12 ký tự.');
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
      toast.add({ type: 'success', title: 'Đã thay đổi mật khẩu.' });
    } catch (cause) {
      setPasswordError(message(cause));
    } finally {
      setChangingPassword(false);
    }
  }

  const roleLabels = React.useMemo(() => {
    if (!user?.memberships.length) return ['Chưa được cấp vai trò'];
    return Array.from(
      new Set(
        user.memberships.map(
          (member) => ROLE_LABELS[member.role] || member.role,
        ),
      ),
    );
  }, [user]);

  const effectiveAvatar = pendingAvatar?.previewUrl ?? avatarUrl;

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 rounded-xl lg:col-span-5" />
          <div className="flex flex-col gap-6 lg:col-span-7">
            <Skeleton className="h-44 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {loadError || 'Không tải được thông tin tài khoản.'}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          Hồ sơ cá nhân
        </h2>
        <Button variant="outline" size="sm" asChild>
          <Link to="/dang-xuat?portal=admin">
            <LogOut data-icon="inline-start" aria-hidden="true" />
            Đăng xuất
          </Link>
        </Button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Card className="gap-4 py-5 shadow-none lg:col-span-5">
          <CardHeader className="px-5">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-primary text-lg font-semibold text-primary-foreground">
                  {effectiveAvatar ? (
                    <img
                      src={effectiveAvatar}
                      alt={`Ảnh đại diện của ${user.displayName}`}
                      className="size-full object-cover"
                    />
                  ) : (
                    <span>{getInitials(displayName || user.displayName)}</span>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) =>
                    void handlePickAvatar(event.target.files?.[0])
                  }
                />
                <Button
                  type="button"
                  size="icon-xs"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Đổi ảnh đại diện"
                  className="absolute -right-1 -bottom-1 rounded-full border-2 border-card"
                >
                  <Camera aria-hidden="true" />
                </Button>
              </div>

              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <CardTitle className="truncate text-base">
                  {user.displayName}
                </CardTitle>
                <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {user.email || 'Chưa cập nhật'}
                  </span>
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {roleLabels.map((label) => (
                    <Badge key={label} variant="secondary">
                      <Shield data-icon="inline-start" aria-hidden="true" />
                      {label}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {pendingAvatar && (
              <div className="mt-3 flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  isDisabled={savingAvatar}
                  onClick={() => void handleConfirmAvatar()}
                >
                  {savingAvatar && <Spinner data-icon="inline-start" />}
                  {savingAvatar ? 'Đang lưu...' : 'Lưu ảnh đại diện'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  isDisabled={savingAvatar}
                  onClick={handleCancelAvatar}
                >
                  Hủy
                </Button>
              </div>
            )}
          </CardHeader>

          <Separator />

          <CardContent className="flex flex-col gap-3 px-5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Trạng thái</span>
              <StatusIndicator
                tone={user.status === 'active' ? 'occupied' : 'neutral'}
                label={user.status === 'active' ? 'Đang hoạt động' : user.status}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Xác minh email</span>
              <span className="font-medium text-foreground tabular-nums">
                {user.emailVerifiedAt
                  ? `Đã xác minh · ${formatDate(user.emailVerifiedAt)}`
                  : 'Chưa xác minh'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Ngày tạo</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatDate(user.createdAt)}
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-7">
          <Card className="gap-4 py-5 shadow-none">
            <CardHeader className="border-b border-border px-5 pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <UserIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                Thông tin cá nhân
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <form onSubmit={handleSaveProfile}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="admin-display-name">
                      Họ và tên
                    </FieldLabel>
                    <Input
                      id="admin-display-name"
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                      minLength={2}
                      maxLength={120}
                      placeholder="Nhập họ và tên"
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="admin-email">Email</FieldLabel>
                    <Input
                      id="admin-email"
                      value={user.email || ''}
                      disabled
                      readOnly
                    />
                  </Field>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      isDisabled={
                        savingProfile ||
                        displayName.trim() === user.displayName ||
                        displayName.trim().length < 2
                      }
                    >
                      {savingProfile && <Spinner data-icon="inline-start" />}
                      {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </Button>
                  </div>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>

          <Card className="gap-4 py-5 shadow-none">
            <CardHeader className="border-b border-border px-5 pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Shield className="size-4 text-muted-foreground" aria-hidden="true" />
                Thay đổi mật khẩu
              </CardTitle>
              <CardDescription>
                Mật khẩu mới cần có ít nhất 12 ký tự.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5">
              <form onSubmit={handleChangePassword}>
                <FieldGroup>
                  {passwordError && (
                    <Alert variant="destructive">
                      <AlertDescription>{passwordError}</AlertDescription>
                    </Alert>
                  )}

                  <Field>
                    <FieldLabel htmlFor="admin-current-password">
                      Mật khẩu hiện tại
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        id="admin-current-password"
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(event) =>
                          setCurrentPassword(event.target.value)
                        }
                        autoComplete="current-password"
                        placeholder="Nhập mật khẩu hiện tại"
                        className="pr-10"
                        required
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setShowCurrentPw((prev) => !prev)}
                        aria-label={
                          showCurrentPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                        }
                        className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showCurrentPw ? (
                          <EyeOff aria-hidden="true" />
                        ) : (
                          <Eye aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="admin-new-password">
                      Mật khẩu mới
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        id="admin-new-password"
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        autoComplete="new-password"
                        placeholder="Tạo mật khẩu mới"
                        className="pr-10"
                        required
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setShowNewPw((prev) => !prev)}
                        aria-label={showNewPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showNewPw ? (
                          <EyeOff aria-hidden="true" />
                        ) : (
                          <Eye aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                    <FieldDescription>
                      Tối thiểu 12 ký tự và khác mật khẩu hiện tại.
                    </FieldDescription>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="admin-confirm-password">
                      Xác nhận mật khẩu mới
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        id="admin-confirm-password"
                        type={showConfirmPw ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        autoComplete="new-password"
                        placeholder="Nhập lại mật khẩu mới"
                        className="pr-10"
                        required
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setShowConfirmPw((prev) => !prev)}
                        aria-label={
                          showConfirmPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                        }
                        className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showConfirmPw ? (
                          <EyeOff aria-hidden="true" />
                        ) : (
                          <Eye aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </Field>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      isDisabled={changingPassword}
                    >
                      {changingPassword && <Spinner data-icon="inline-start" />}
                      {changingPassword
                        ? 'Đang cập nhật...'
                        : 'Cập nhật mật khẩu'}
                    </Button>
                  </div>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
