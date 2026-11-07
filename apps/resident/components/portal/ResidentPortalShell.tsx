'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Receipt, Zap, FileText, Bell, User } from 'lucide-react';
import { LogoutLink, usePortalSession } from '@/components/auth/PortalSessionGate';

export function ResidentPortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = usePortalSession();
  const pageTitle = pathname.startsWith('/energy') ? 'Năng lượng'
    : pathname.startsWith('/invoices') ? 'Hóa đơn'
      : pathname.startsWith('/contracts') ? 'Hợp đồng' : 'Trang chủ';
  const navItems = [
    { href: '/', label: 'Trang chủ', icon: Home },
    { href: '/invoices', label: 'Hóa đơn', icon: Receipt },
    { href: '/energy', label: 'Năng lượng', icon: Zap },
    { href: '/contracts', label: 'Hợp đồng', icon: FileText },
  ];

  return <div className="min-h-screen flex flex-col max-w-md mx-auto bg-white border-x border-border shadow-sm">
    <header className="h-14 px-4 border-b border-border flex items-center justify-between bg-white/95 backdrop-blur-md sticky top-0 z-40 shrink-0">
      <div className="flex flex-col justify-center min-w-0 pr-2">
        <h1 className="text-sm font-semibold text-navy tracking-tight truncate">{pageTitle}</h1>
        <span className="text-[11px] text-muted font-medium truncate">HKDN · {user.displayName}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="w-9 h-9 flex items-center justify-center text-muted rounded-sm" title="Thông báo"><Bell className="w-4 h-4" /></span>
        <div className="w-7 h-7 rounded-full bg-navy flex items-center justify-center text-white" title={user.displayName}><User className="w-4 h-4" /></div>
      </div>
    </header>
    <main className="flex-1 p-4 overflow-auto bg-paper">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3 text-xs">
        <span className="font-medium text-charcoal break-words">Xin chào, {user.displayName}</span>
        <LogoutLink />
      </div>
      {children}
    </main>
    <nav aria-label="Điều hướng cư dân" className="border-t border-border bg-white grid grid-cols-4 text-center text-[11px] py-1.5 sticky bottom-0 z-40 shrink-0 shadow-[0_-1px_6px_rgba(0,0,0,0.03)]">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
        return <Link key={href} href={href} className={`flex flex-col items-center justify-center py-1 transition-colors ${active ? 'text-navy font-semibold' : 'text-muted hover:text-charcoal'}`}>
          <Icon className={`w-4 h-4 mb-0.5 ${active ? 'text-navy stroke-[2.2]' : 'text-muted'}`} /><span>{label}</span>
        </Link>;
      })}
    </nav>
  </div>;
}
