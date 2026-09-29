'use client';

import Link from 'next/link';

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-paper">
      <div className="w-full max-w-sm bg-white border border-border p-8 rounded-sm">
        <div className="mb-6">
          <span className="text-xs uppercase tracking-wider text-muted font-medium">Hệ thống HKDN</span>
          <h2 className="text-xl font-semibold text-charcoal mt-1">Đăng nhập Quản trị</h2>
          <p className="text-xs text-muted mt-1">Nhập tài khoản quản lý để tiếp tục</p>
        </div>

        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1" htmlFor="identifier">
              Email hoặc Số điện thoại
            </label>
            <input
              id="identifier"
              type="text"
              placeholder="admin@hkdn.vn"
              className="w-full px-3 py-2 text-sm border border-border rounded-sm focus:outline-none focus:border-navy"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-charcoal mb-1" htmlFor="password">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm border border-border rounded-sm focus:outline-none focus:border-navy"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 bg-navy text-white text-sm font-medium hover:bg-navy-light transition-colors rounded-sm"
          >
            Đăng nhập
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-border text-center">
          <Link href="/" className="text-xs text-muted hover:text-navy transition-colors">
            &larr; Quay lại trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
