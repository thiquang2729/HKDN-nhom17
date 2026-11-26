import * as React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { AdminSidebar } from '@/features/admin/components/admin-sidebar';
import { AdminSampleStoreProvider } from '@/features/admin/data/admin-sample-store';
import {
  canAccessAdminItem,
  findAdminNavItem,
  type AdminNavItem,
  type AdminPortalRole,
} from '@/features/admin/navigation/admin-navigation';
import {
  getSavedTenantId,
  saveSelectedTenantId,
  selectAdminMembership,
} from '@/features/admin/lib/tenant-context';
import { useOptionalPortalSession } from '@/ported/admin/components/auth/PortalSessionGate';

export interface AdminOutletContext {
  role: AdminPortalRole;
  activeItem: AdminNavItem;
}

const ROLE_OPTIONS: readonly { value: AdminPortalRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
];

export function AdminLayout() {
  const { pathname } = useLocation();
  const sessionUser = useOptionalPortalSession();
  const [previewRole, setPreviewRole] = React.useState<AdminPortalRole>('admin');

  const resolvedMembership = React.useMemo(
    () =>
      sessionUser
        ? selectAdminMembership(sessionUser.memberships, getSavedTenantId())
        : null,
    [sessionUser],
  );

  React.useEffect(() => {
    if (resolvedMembership) {
      saveSelectedTenantId(resolvedMembership.tenantId);
    }
  }, [resolvedMembership]);

  const hasValidSessionRole = sessionUser ? resolvedMembership !== null : true;
  const role: AdminPortalRole = sessionUser
    ? (resolvedMembership?.role ?? 'manager')
    : previewRole;
  const activeItem = findAdminNavItem(pathname);
  const hasAccess =
    hasValidSessionRole &&
    (activeItem ? canAccessAdminItem(activeItem, role) : role === 'admin');

  return (
    <AdminSampleStoreProvider>
      <SidebarProvider
        style={
          {
            '--sidebar-width': '15.5rem',
            '--sidebar-width-icon': 'calc(3rem + 1px)',
          } as React.CSSProperties
        }
      >
      <AdminSidebar role={role} user={sessionUser} />

      <SidebarInset className="min-w-0 bg-background">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <SidebarTrigger
              className="-ml-1 text-foreground hover:bg-accent hover:text-accent-foreground"
              aria-label="Đóng hoặc mở thanh điều hướng"
              title="Đóng hoặc mở thanh điều hướng (Ctrl+B)"
            />
            <Separator orientation="vertical" className="h-4" />
            <div className="flex min-w-0 items-baseline gap-2">
              <h1 className="truncate text-sm font-semibold text-foreground">
                {activeItem ? activeItem.label : 'Cổng quản trị'}
              </h1>
              {activeItem && (
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {activeItem.screenCode}
                </span>
              )}
            </div>
          </div>

          {!sessionUser && (
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden text-xs text-muted-foreground md:inline">
                Xem trước vai trò:
              </span>
              <div
                role="group"
                aria-label="Chọn vai trò xem trước giao diện"
                className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
              >
                {ROLE_OPTIONS.map((option) => {
                  const selected = previewRole === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPreviewRole(option.value)}
                      className={cn(
                        'rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        <div className="flex-1 px-6 py-6">
          {!hasValidSessionRole ? (
            <section
              role="alert"
              aria-labelledby="forbidden-membership-title"
              className="max-w-2xl rounded-lg border border-border bg-card p-6"
            >
              <div className="flex items-start gap-3">
                <ShieldAlert
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-destructive"
                />
                <div className="space-y-3">
                  <h2
                    id="forbidden-membership-title"
                    className="text-base font-semibold text-foreground"
                  >
                    Tài khoản không có quyền truy cập Cổng quản trị
                  </h2>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Hệ thống chỉ cho phép vai trò <span className="font-medium text-foreground">admin</span> hoặc{' '}
                    <span className="font-medium text-foreground">manager</span> đang hoạt động truy cập Cổng quản trị theo{' '}
                    <code>docs/ROLES.md</code>.
                  </p>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/dang-xuat">Đăng xuất</Link>
                  </Button>
                </div>
              </div>
            </section>
          ) : !hasAccess && activeItem ? (
            <section
              role="alert"
              aria-labelledby="forbidden-title"
              className="max-w-2xl rounded-lg border border-border bg-card p-6"
            >
              <div className="flex items-start gap-3">
                <ShieldAlert
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-destructive"
                />
                <div className="space-y-3">
                  <h2 id="forbidden-title" className="text-base font-semibold text-foreground">
                    Không có quyền truy cập màn hình này
                  </h2>
                  <p className="text-sm leading-6 text-muted-foreground">
                    Mục <span className="font-medium text-foreground">{activeItem.label}</span> (
                    {activeItem.screenCode}) chỉ dành cho vai trò <span className="font-medium text-foreground">admin</span> theo{' '}
                    <code>docs/ROLES.md</code>. Vai trò <span className="font-medium text-foreground">manager</span> không được xem hoặc thao tác dữ liệu này, và backend vẫn sẽ kiểm tra quyền độc lập khi triển khai API.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/admin/rooms">Về Phòng &amp; sơ đồ</Link>
                  </Button>
                </div>
              </div>
            </section>
          ) : activeItem ? (
            <Outlet context={{ role, activeItem } satisfies AdminOutletContext} />
          ) : (
            <Outlet />
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>
    </AdminSampleStoreProvider>
  );
}

