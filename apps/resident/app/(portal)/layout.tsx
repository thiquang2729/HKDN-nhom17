'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Receipt, Zap, FileText, Bell, User } from 'lucide-react';
import { PortalSessionGate, LogoutLink, usePortalSession } from '@/components/auth/PortalSessionGate';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalSessionGate><PortalShell>{children}</PortalShell></PortalSessionGate>;
}

function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = usePortalSession();

  const getPageHeader = () => {
    if (pathname.startsWith('/energy')) {
      return {
        title: 'Năng Lượng Tiêu Thụ',
        subtitle: 'P.402 - Landmark 1',
        hasLiveDot: true,
      };
    }
    if (pathname.startsWith('/invoices')) {
      return {
        title: 'Hóa Đơn Cư Dân',
        subtitle: 'P.402 - Landmark 1',
        hasLiveDot: false,
      };
    }
    if (pathname.startsWith('/contracts')) {
      return {
        title: 'Hợp Đồng Cư Dân',
        subtitle: 'P.402 - Landmark 1',
        hasLiveDot: false,
      };
    }
    return {
      title: 'HKDN Cư Dân',
      subtitle: 'Landmark 1',
      hasLiveDot: false,
    };
  };

  const headerInfo = getPageHeader();

  const navItems = [
    { href: '/', label: 'Trang chủ', icon: Home },
    { href: '/invoices', label: 'Hóa đơn', icon: Receipt },
    { href: '/energy', label: 'Năng lượng', icon: Zap },
    { href: '/contracts', label: 'Hợp đồng', icon: FileText },
  ];

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto bg-white border-x border-border shadow-sm">
      {/* Top Header matching Stitch Resident shell */}
      <header className="h-14 px-4 border-b border-border flex items-center justify-between bg-white/95 backdrop-blur-md sticky top-0 z-40 shrink-0">
        <div className="flex flex-col justify-center min-w-0 pr-2">
          <h1 className="text-sm font-semibold text-navy tracking-tight truncate">
            {headerInfo.title}
          </h1>
          <div className="flex items-center gap-1.5 mt-0.5">
            {headerInfo.hasLiveDot && (
              <span className="w-1.5 h-1.5 rounded-full bg-status-success shrink-0" />
            )}
            <span className="text-[11px] text-muted font-medium truncate">
              {headerInfo.subtitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            className="w-9 h-9 flex items-center justify-center text-muted hover:text-navy rounded-sm transition-colors"
            title="Thông báo"
          >
            <Bell className="w-4 h-4" />
          </button>
          <div className="w-7 h-7 rounded-full bg-navy flex items-center justify-center text-white" title={user.displayName}>
            <User className="w-4 h-4" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 overflow-auto bg-paper">
        <div className="mb-4 border-b border-border pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-charcoal break-words">{user.displayName}</span>
            <LogoutLink />
          </div>
          <p className="text-xs text-charcoal leading-relaxed">Bản xem thử: phòng P.402, hóa đơn và năng lượng là dữ liệu mô phỏng, chưa gắn với tài khoản.</p>
        </div>
        {children}
      </main>

      {/* Bottom Navigation matching Stitch 4-item shell */}
      <nav className="border-t border-border bg-white grid grid-cols-4 text-center text-[11px] py-1.5 sticky bottom-0 z-40 shrink-0 shadow-[0_-1px_6px_rgba(0,0,0,0.03)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === '/'
            ? pathname === '/'
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-1 transition-colors ${
                isActive
                  ? 'text-navy font-semibold'
                  : 'text-muted hover:text-charcoal'
              }`}
            >
              <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-navy stroke-[2.2]' : 'text-muted'}`} />
              <span className="text-[10px] sm:text-[11px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
