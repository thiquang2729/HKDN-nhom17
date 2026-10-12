'use client';

import Link from 'next/link';
import { PortalSessionGate, LogoutLink, usePortalSession } from '@/components/auth/PortalSessionGate';

export default function ResidentHomePage() {
  return <PortalSessionGate><ResidentHome /></PortalSessionGate>;
}

function ResidentHome() {
  const user = usePortalSession();
  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-paper">
      <div className="w-full max-w-sm bg-white border border-border p-6 rounded-sm">
        <span className="text-xs uppercase tracking-wider text-muted font-medium">Cổng Cư Dân</span>
        <h1 className="text-lg font-semibold text-charcoal mt-1">Xin chào, {user.displayName}</h1>
        <p className="text-xs text-charcoal mt-1">Bản xem thử: phòng và hóa đơn bên dưới là dữ liệu mô phỏng, chưa gắn với tài khoản.</p>
        <LogoutLink />

        <div className="my-6 p-4 bg-paper border border-border rounded-sm">
          <div className="text-xs text-muted">Hóa đơn cần thanh toán</div>
          <div className="text-xl font-semibold text-charcoal mt-1">3.450.000 ₫</div>
          <div className="text-[11px] text-status-warning mt-1">Hạn thanh toán: 05/10/2026</div>
        </div>

        <div className="space-y-2">
          <Link
            href="/invoices"
            className="block w-full py-2.5 px-4 text-center text-xs font-medium bg-navy text-white hover:bg-navy-light transition-colors rounded-sm"
          >
            Xem hóa đơn &amp; Mã VietQR
          </Link>
          <Link
            href="/contracts"
            className="block w-full py-2.5 px-4 text-center text-xs font-medium border border-border text-charcoal hover:bg-paper transition-colors rounded-sm"
          >
            Thông tin hợp đồng &amp; tài sản
          </Link>
        </div>
      </div>
    </div>
  );
}
