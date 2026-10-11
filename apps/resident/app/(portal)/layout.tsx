import Link from 'next/link';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto bg-white border-x border-border">
      {/* Top Bar */}
      <header className="px-4 py-3 border-b border-border flex items-center justify-between">
        <Link href="/" className="text-sm font-semibold text-charcoal">
          HKDN Cư Dân
        </Link>
        <span className="text-xs text-muted">P201</span>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 overflow-auto bg-paper">
        {children}
      </main>

      {/* Bottom Navigation for Mobile */}
      <nav className="border-t border-border bg-white grid grid-cols-2 text-center text-xs py-2">
        <Link
          href="/invoices"
          className="py-1 text-charcoal hover:text-navy font-medium"
        >
          Hóa đơn
        </Link>
        <Link
          href="/contracts"
          className="py-1 text-charcoal hover:text-navy font-medium"
        >
          Hợp đồng
        </Link>
      </nav>
    </div>
  );
}
