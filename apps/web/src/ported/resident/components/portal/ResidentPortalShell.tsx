'use client';

import { useState } from 'react';
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import Link from '@/ported/compat/link';
import { usePathname } from '@/ported/compat/navigation';
import { Home, Bell, MessageCircle, User } from 'lucide-react';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { profileSettingsUrl } from '@/ported/resident/lib/portal-auth';
import { useResidentLive, ResidentNoticesCard } from './resident-live-data';
import RoomChatWidget from '@/ported/RoomChatWidget';

export function ResidentPortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = usePortalSession();
  const {unreadCount}=useResidentLive();
  const [noticesOpen,setNoticesOpen]=useState(false);
  const [chatUnread,setChatUnread]=useState(0);
  const active=user.memberships.filter(m=>m.role==='resident'&&m.status==='active');
  const saved=localStorage.getItem('hkdn_tenant_id');
  const tenantId=active.find(m=>m.tenantId===saved)?.tenantId??(active.length===1?active[0]?.tenantId:'')??'';
  const profileUrl = profileSettingsUrl();
  const pageTitle = pathname.startsWith('/chat') ? 'Trò chuyện'
    : pathname.startsWith('/energy') ? 'Năng lượng'
    : pathname.startsWith('/invoices') ? 'Hóa đơn'
      : pathname.startsWith('/contracts') ? 'Hợp đồng' : 'Trang chủ';
  const navItems = [
    { href: '/resident', label: 'Trang chủ', icon: Home, active: pathname === '/resident' },
    { href: profileUrl, label: 'Tài khoản', icon: User, active: false },
  ];

  return <div className="min-h-screen flex flex-col max-w-md mx-auto bg-white border-x border-border shadow-sm">
    <header className="h-14 px-4 border-b border-border flex items-center justify-between bg-white/95 backdrop-blur-md sticky top-0 z-40 shrink-0">
      <Link href={profileUrl} className="flex flex-col justify-center min-w-0 pr-2 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy" aria-label="Mở hồ sơ cá nhân">
        <h1 className="text-sm font-semibold text-navy tracking-tight truncate">{pageTitle}</h1>
        <span className="text-[11px] text-muted font-medium truncate">HKDN</span>
      </Link>
      <div className="flex items-center gap-1 shrink-0">
        <button type="button" className="relative w-9 h-9 flex items-center justify-center text-muted rounded-sm hover:bg-slate-50" aria-label={"Thông báo, "+unreadCount+" chưa đọc"} aria-expanded={noticesOpen} onClick={()=>setNoticesOpen(v=>!v)}><Bell className="w-4 h-4"/>{unreadCount>0&&<span className="absolute top-0 right-0 rounded-full bg-red-600 text-white text-[9px] min-w-4 px-1">{unreadCount}</span>}</button>
        <button type="button" onClick={() => window.dispatchEvent(new Event('hkdn:open-room-chat'))} aria-label={'Chat với chủ nhà, '+chatUnread+' tin chưa đọc'} title="Chat với chủ nhà" className="relative w-9 h-9 flex items-center justify-center text-muted rounded-sm hover:bg-slate-50 hover:text-navy"><MessageCircle className="w-4 h-4" />{chatUnread>0&&<span className="absolute top-0 right-0 rounded-full bg-red-600 text-white text-[9px] min-w-4 px-1">{chatUnread}</span>}</button>
        <Link href={profileUrl} aria-label="Mở hồ sơ cá nhân" className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
            : <div className="w-7 h-7 rounded-full bg-navy flex items-center justify-center text-white" title="Tài khoản cá nhân"><User className="w-4 h-4" /></div>}
        </Link>
      </div>
    </header>
    <main className="flex-1 p-4 overflow-auto bg-paper">
      <div className="mb-4 border-b border-border pb-3 text-xs">
        <span className="font-medium text-charcoal break-words">Xin chào, {user.displayName}</span>
      </div>
      {children}
    </main>
    <nav aria-label="Điều hướng cư dân" className="border-t border-border bg-white grid grid-cols-2 text-center text-[11px] py-1.5 sticky bottom-0 z-40 shrink-0 shadow-[0_-1px_6px_rgba(0,0,0,0.03)]">
      {navItems.map(({ href, label, icon: Icon, active }) => {
        const content = <><Icon className={`w-4 h-4 mb-0.5 ${active ? 'text-navy stroke-[2.2]' : 'text-muted'}`} /><span>{label}</span></>;
        const className = `flex flex-col items-center justify-center py-1 transition-colors ${active ? 'text-navy font-semibold' : 'text-muted hover:text-charcoal'}`;
        return href === '/' ? <Link key={label} href={href} className={className}>{content}</Link>
          : <Link key={label} href={href} className={className}>{content}</Link>;
      })}
    </nav>
              <Dialog open={noticesOpen} onOpenChange={setNoticesOpen}><DialogHeader><DialogTitle>Thông báo</DialogTitle><DialogDescription>Thông báo của chủ trọ và hóa đơn của bạn</DialogDescription></DialogHeader><ResidentNoticesCard/></Dialog>
    <RoomChatWidget resident initialTenantId={tenantId} onUnreadChange={setChatUnread} />
</div>;
}
