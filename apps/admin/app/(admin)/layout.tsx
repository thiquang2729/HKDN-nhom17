'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, Grid3X3, Zap, Bell, Search, ChevronDown } from 'lucide-react';
import { PortalSessionGate, LogoutLink, usePortalSession } from '@/components/auth/PortalSessionGate';

export default function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalSessionGate><AdminShell>{children}</AdminShell></PortalSessionGate>;
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = usePortalSession();

  const navItems = [
    { href: '/facilities', label: 'Cơ sở vận hành', icon: Building2 },
    { href: '/rooms', label: 'Ma trận phòng', icon: Grid3X3 },
    { href: '/energy', label: 'Năng lượng', icon: Zap },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-paper">
      {/* Sidebar */}
      <aside className="w-full md:w-60 bg-white border-r border-border flex flex-col shrink-0">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-sm bg-navy text-white flex items-center justify-center font-bold text-xs">
              HK
            </div>
            <div>
              <div className="text-xs font-semibold text-charcoal">HKDN Admin</div>
              <div className="text-[10px] text-muted">Quản lý bất động sản</div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between text-xs text-charcoal">
            <span className="font-medium truncate">Tòa HKDN Landmark 1</span>
            <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
          </div>
        </div>

        <nav className="p-2 space-y-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-sm transition-colors ${
                  isActive
                    ? 'bg-paper text-navy font-semibold'
                    : 'text-charcoal hover:bg-paper hover:text-navy'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-navy' : 'text-muted'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border">
          <LogoutLink />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="h-14 bg-white border-b border-border px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4 flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm phòng, cư dân hoặc công tơ..."
                className="w-full h-8 pl-8 pr-3 text-xs bg-paper border border-border rounded-sm focus:outline-none focus:border-navy text-charcoal placeholder-muted"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="relative p-1.5 text-muted hover:text-charcoal hover:bg-paper rounded-sm transition-colors"
              title="Thông báo"
            >
              <Bell className="w-4 h-4" />
              <span className="w-1.5 h-1.5 bg-status-danger rounded-full absolute top-1 right-1" />
            </button>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2 text-xs">
              <div className="w-7 h-7 rounded-full bg-navy text-white text-[11px] font-semibold flex items-center justify-center">
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <div className="font-medium text-charcoal leading-none">{user.displayName}</div>
                <div className="text-[10px] text-muted mt-0.5">Tài khoản quản trị</div>
              </div>
            </div>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 p-6 overflow-auto">
          <p className="mb-4 text-xs text-charcoal border-b border-border pb-3">Bản xem thử: dữ liệu cơ sở, phòng và năng lượng là dữ liệu mô phỏng, chưa gắn với tài khoản.</p>
          {children}
        </main>
      </div>
    </div>
  );
}
