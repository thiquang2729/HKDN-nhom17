import * as React from 'react';
import { Activity, Building2 } from 'lucide-react';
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

interface AdminSidebarProps {
  role: AdminPortalRole;
}

const navButtonClassName = cn(
  'relative h-8 rounded-md px-2.5 gap-2.5 text-[13.5px] font-normal text-sidebar-foreground/85 transition-colors',
  'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  'data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground',
  'data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-[2.5px] data-[active=true]:before:rounded-r-full data-[active=true]:before:bg-sidebar-primary',
  'group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:before:hidden',
);

export function AdminSidebar({ role }: AdminSidebarProps) {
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
              <Link to="/admin/room-matrix">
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
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Kiểm tra hệ thống"
              className={navButtonClassName}
            >
              <Link to="/">
                <Activity aria-hidden="true" className="size-4" />
                <span>Kiểm tra hệ thống</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
