import * as React from 'react';
import { Building2, LogOut } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import {
  ADMIN_ACCOUNT_ITEM,
  getVisibleAdminNavGroups,
  isAdminNavItemActive,
  type AdminPortalRole,
} from '@/features/admin/navigation/admin-navigation';

interface AdminSidebarUser {
  displayName: string;
  avatarDataUrl?: string | null;
}

interface AdminSidebarProps {
  role: AdminPortalRole;
  user?: AdminSidebarUser | null;
}

const navButtonClassName = cn(
  'relative h-8 rounded-md px-2.5 gap-2.5 text-[13.5px] font-normal text-sidebar-foreground/85 transition-colors',
  'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  'data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground',
  'data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-[2.5px] data-[active=true]:before:rounded-r-full data-[active=true]:before:bg-sidebar-primary',
  'group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:before:hidden',
);

export function AdminSidebar({ role, user }: AdminSidebarProps) {
  const { pathname } = useLocation();
  const visibleGroups = getVisibleAdminNavGroups(role);
  const AccountIcon = ADMIN_ACCOUNT_ITEM.icon;

  return (
    <Sidebar collapsible="icon" variant="sidebar" aria-label="Điều hướng cổng quản trị">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-2.5 group-data-[collapsible=icon]:px-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              tooltip="HKDN — Admin Portal"
              className="gap-2.5 hover:bg-sidebar-accent group-data-[collapsible=icon]:mx-auto"
            >
              <Link to="/admin/rooms">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                  <Building2 aria-hidden="true" className="size-4" />
                </div>
                <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                    HKDN
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    Admin Portal
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-0 py-1.5">
        {visibleGroups.map((group, index) => (
          <React.Fragment key={group.id}>
            {index > 0 && (
              <SidebarSeparator className="mx-3 my-1.5 group-data-[collapsible=icon]:mx-2" />
            )}
            <SidebarGroup className="px-2 py-1">
              <SidebarGroupLabel className="h-7 px-2.5 text-xs font-medium text-muted-foreground">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isAdminNavItemActive(pathname, item.path);

                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.label}
                          className={navButtonClassName}
                        >
                          <Link
                            to={item.path}
                            aria-current={active ? 'page' : undefined}
                          >
                            <Icon aria-hidden="true" className="size-4" />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </React.Fragment>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-2 py-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            {user ? (
              <SidebarMenuButton
                asChild
                size="lg"
                isActive={isAdminNavItemActive(pathname, ADMIN_ACCOUNT_ITEM.path)}
                tooltip={`${user.displayName} (${role === 'admin' ? 'Admin' : 'Quản lý'})`}
                className="gap-2.5 rounded-md px-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:mx-auto"
              >
                <Link
                  to="/tai-khoan?portal=admin"
                  aria-label={`Mở hồ sơ cá nhân của ${user.displayName}`}
                >
                  {user.avatarDataUrl ? (
                    <img
                      src={user.avatarDataUrl}
                      alt=""
                      className="size-7 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-semibold text-sidebar-primary-foreground">
                      {user.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-[13px] font-medium text-foreground">
                      {user.displayName}
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {role === 'admin' ? 'Admin' : 'Quản lý'}
                    </span>
                  </div>
                </Link>
              </SidebarMenuButton>
            ) : (
              <SidebarMenuButton
                asChild
                isActive={isAdminNavItemActive(pathname, ADMIN_ACCOUNT_ITEM.path)}
                tooltip={ADMIN_ACCOUNT_ITEM.label}
                className={navButtonClassName}
              >
                <Link
                  to={ADMIN_ACCOUNT_ITEM.path}
                  aria-current={
                    isAdminNavItemActive(pathname, ADMIN_ACCOUNT_ITEM.path)
                      ? 'page'
                      : undefined
                  }
                >
                  <AccountIcon aria-hidden="true" className="size-4" />
                  <span>{ADMIN_ACCOUNT_ITEM.label}</span>
                </Link>
              </SidebarMenuButton>
            )}
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Đăng xuất"
              className={navButtonClassName}
            >
              <Link to="/dang-xuat?portal=admin">
                <LogOut aria-hidden="true" className="size-4" />
                <span>Đăng xuất</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
