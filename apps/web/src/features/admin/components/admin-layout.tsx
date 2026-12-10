import * as React from 'react';
import { MessageCircle, ShieldAlert } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { AdminSidebar } from '@/features/admin/components/admin-sidebar';
import { AdminNotificationsBell } from '@/features/admin/components/admin-notifications-bell';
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
import RoomChatWidget from '@/ported/RoomChatWidget';

export interface AdminOutletContext {
  role: AdminPortalRole;
  activeItem: AdminNavItem;
  facilityName?: string | null | undefined;
}

export function AdminLayout() {
  const { pathname } = useLocation();
  const sessionUser = useOptionalPortalSession();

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

  const hasValidSessionRole = resolvedMembership !== null;
  const role: AdminPortalRole = resolvedMembership?.role ?? 'manager';
  const facilityName = resolvedMembership?.tenantName ?? null;
  const activeItem = findAdminNavItem(pathname);
  const hasAccess =
    hasValidSessionRole &&
    (activeItem ? canAccessAdminItem(activeItem, role) : role === 'admin');

  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 64)',
          '--sidebar-width-icon': 'calc(var(--spacing) * 12)',
          '--header-height': 'calc(var(--spacing) * 16)',
        } as React.CSSProperties
      }
    >
      <AdminSidebar variant="inset" role={role} user={sessionUser} />

      <SidebarInset className="min-w-0 bg-card md:peer-data-[variant=inset]:border md:peer-data-[variant=inset]:border-border/70">
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b border-border transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger
              className="-ml-1 text-foreground hover:bg-accent hover:text-accent-foreground"
              aria-label="Đóng hoặc mở thanh điều hướng"
              title="Đóng hoặc mở thanh điều hướng (Ctrl+B)"
            />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="min-w-0 truncate font-semibold tracking-tight text-foreground">
              {activeItem ? activeItem.label : 'Cổng quản trị'}
            </h1>
            {hasValidSessionRole && resolvedMembership && (
              <div className="ml-auto flex shrink-0 items-center">
                <AdminNotificationsBell key={resolvedMembership.tenantId} tenantId={resolvedMembership.tenantId} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Chat cư dân"
                  title="Chat cư dân"
                  onClick={() => window.dispatchEvent(new Event('hkdn:open-room-chat'))}
                >
                  <MessageCircle aria-hidden="true" className="size-4" />
                </Button>
              </div>
            )}
          </div>
        </header>

        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 px-4 py-4 md:gap-6 md:py-6 lg:px-6">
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
                <Outlet context={{ role, activeItem, facilityName } satisfies AdminOutletContext} />
              ) : (
                <Outlet />
              )}
            </div>
          </div>
        </div>
      </SidebarInset>
          <RoomChatWidget hideLauncher initialTenantId={resolvedMembership?.tenantId ?? ''} />
    </SidebarProvider>
  );
}
