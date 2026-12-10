import * as React from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import Link from '@/ported/compat/link';
import { cn } from '@/lib/utils';

export interface LoginFormProps extends Omit<React.ComponentProps<'form'>, 'onSubmit'> {
  email: string;
  password: string;
  busy?: boolean;
  error?: string;
  success?: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function LoginForm({
  className,
  email,
  password,
  busy = false,
  error = '',
  success = '',
  onEmailChange,
  onPasswordChange,
  onSubmit,
  ...props
}: LoginFormProps) {
  const [showPassword, setShowPassword] = React.useState(false);

  return (
    <form
      onSubmit={onSubmit}
      className={cn('flex flex-col gap-6', className)}
      {...props}
    >
      <FieldGroup>
        <div className="w-full text-center [container-type:inline-size]">
          <h1 className="text-[clamp(1rem,8cqi,2rem)]! font-bold tracking-tight whitespace-nowrap text-foreground">
            Đăng nhập tài khoản
          </h1>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && !error && (
          <Alert>
            <CheckCircle2 aria-hidden="true" className="text-[var(--status-occupied)]" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="ban@gmail.com"
            autoComplete="username"
            maxLength={254}
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              className="pr-10"
              required
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )}
            </Button>
          </div>
        </Field>

        <Field>
          <Link href="/dang-ky" title="Đăng ký tài khoản chủ nhà" className="self-end text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
            Đăng ký
          </Link>
          <Button type="submit" className="w-full" isDisabled={busy}>
            {busy && <Spinner data-icon="inline-start" />}
            {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
