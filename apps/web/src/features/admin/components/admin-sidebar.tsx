import * as React from 'react';
import { Building2, LogOut, MoreVertical, UserCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  useSidebar,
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
  avatarUrl?: string | null;
}

interface AdminSidebarProps extends Omit<React.ComponentProps<typeof Sidebar>, 'children'> {
  role: AdminPortalRole;
  user?: AdminSidebarUser | null;
}

const navButtonClassName = cn(
  'h-8 rounded-md px-2.5 gap-2.5 text-[13.5px] font-normal text-sidebar-foreground/85 transition-colors',
  'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  'data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground',
  'group-data-[collapsible=icon]:mx-auto',
);

export function AdminSidebar({
  role,
  user,
  variant = 'inset',
  ...props
}: AdminSidebarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isMobile } = useSidebar();
  const visibleGroups = getVisibleAdminNavGroups(role);

  const roleLabel = role === 'admin' ? 'Admin' : 'Quản lý';
  const displayName = user?.displayName ?? ADMIN_ACCOUNT_ITEM.label;
  const initials = (user?.displayName ?? 'AD').slice(0, 2).toUpperCase();
  const accountPath = user ? '/tai-khoan?portal=admin' : ADMIN_ACCOUNT_ITEM.path;

  return (
    <Sidebar
      collapsible="icon"
      variant={variant}
      aria-label="Điều hướng cổng quản trị"
      {...props}
    >
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="HKDN — Admin Portal"
              className="data-[slot=sidebar-menu-button]:!p-1.5 hover:bg-sidebar-accent group-data-[collapsible=icon]:mx-auto"
            >
              <Link to="/admin/rooms">
                <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                  <Building2 aria-hidden="true" className="size-3.5" />
                </div>
                <span className="truncate text-base font-semibold tracking-tight text-foreground group-data-[collapsible=icon]:hidden">
                  HKDN
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel className="text-xs font-medium text-muted-foreground">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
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
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenuTrigger>
              <SidebarMenuButton
                asChild
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:mx-auto"
              >
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Tùy chọn tài khoản ${displayName}`}
                  title={`${displayName} (${roleLabel})`}
                  className="h-12 w-full justify-start gap-2.5 rounded-md px-2 font-normal text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
                >
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt=""
                      className="size-8 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">
                      {initials}
                    </div>
                  )}
                  <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate font-medium text-foreground">
                      {displayName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {roleLabel}
                    </span>
                  </div>
                  <MoreVertical
                    aria-hidden="true"
                    className="ml-auto size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                  />
                </Button>
              </SidebarMenuButton>

              <DropdownMenu
                placement={isMobile ? 'top end' : 'right bottom'}
                offset={6}
                popoverClassName="min-w-56 rounded-lg"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="p-0 font-normal">
                    <div className="flex items-center gap-2.5 px-2 py-1.5 text-left text-sm">
                      {user?.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt=""
                          className="size-8 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">
                          {initials}
                        </div>
                      )}
                      <div className="grid flex-1 text-left text-sm leading-tight">
                        <span className="truncate font-medium text-foreground">
                          {displayName}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {roleLabel}
                        </span>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    textValue={ADMIN_ACCOUNT_ITEM.label}
                    onAction={() => navigate(accountPath)}
                  >
                    <UserCheck aria-hidden="true" className="size-4" />
                    <span>{ADMIN_ACCOUNT_ITEM.label}</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  textValue="Đăng xuất"
                  variant="destructive"
                  onAction={() => navigate('/dang-xuat?portal=admin')}
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  <span>Đăng xuất</span>
                </DropdownMenuItem>
              </DropdownMenu>
            </DropdownMenuTrigger>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
