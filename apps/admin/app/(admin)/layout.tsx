import Link from 'next/link';

export default function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-paper">
      {/* Sidebar */}
      <aside className="w-full md:w-60 bg-white border-r border-border flex flex-col shrink-0">
        <div className="p-4 border-b border-border">
          <div className="text-xs font-semibold text-muted uppercase tracking-wider">HKDN Admin</div>
          <div className="text-sm font-medium text-charcoal truncate mt-0.5">Tòa nhà Sài Gòn Central</div>
        </div>

        <nav className="p-2 space-y-1 flex-1">
          <Link
            href="/facilities"
            className="flex items-center px-3 py-2 text-xs font-medium text-charcoal hover:bg-paper rounded-sm"
          >
            Cơ sở vận hành
          </Link>
          <Link
            href="/rooms"
            className="flex items-center px-3 py-2 text-xs font-medium text-charcoal hover:bg-paper rounded-sm"
          >
            Ma trận phòng
          </Link>
        </nav>

        <div className="p-3 border-t border-border">
          <Link
            href="/login"
            className="block text-xs text-muted hover:text-charcoal transition-colors"
          >
            Đăng xuất
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 overflow-auto">
        {children}
      </main>
    </div>
  );
}
