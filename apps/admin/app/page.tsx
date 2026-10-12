import Link from 'next/link';

export default function AdminHomePage() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-6 bg-paper">
      <div className="w-full max-w-md bg-white border border-border p-8 rounded-sm shadow-none">
        <h1 className="text-xl font-semibold text-charcoal mb-2">HKDN Admin Portal</h1>
        <p className="text-sm text-muted mb-6">
          Hệ thống điều hành và vận hành bất động sản đa cơ sở.
        </p>
        <div className="space-y-3">
          <Link
            href="/facilities"
            className="block w-full py-2.5 px-4 text-center text-sm font-medium bg-navy text-white hover:bg-navy-light transition-colors rounded-sm"
          >
            Quản lý cơ sở &amp; phòng
          </Link>
          <Link
            href="/login"
            className="block w-full py-2.5 px-4 text-center text-sm font-medium border border-border text-charcoal hover:bg-paper transition-colors rounded-sm"
          >
            Đăng nhập bằng tài khoản HKDN
          </Link>
        </div>
      </div>
    </div>
  );
}
