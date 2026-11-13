import Link from '@/ported/compat/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  CircleDollarSign,
  FileClock,
  Zap,
} from 'lucide-react';

const reportMonth = new Intl.DateTimeFormat('vi-VN', {
  month: 'long',
  year: 'numeric',
}).format(new Date());

const metrics = [
  {
    label: 'Tỷ lệ lấp đầy',
    description: 'Căn/phòng đang có người ở trên tổng số căn/phòng',
    icon: Building2,
  },
  {
    label: 'Tiền thuê đã thu',
    description: 'Số tiền đã thu trong kỳ báo cáo',
    icon: CircleDollarSign,
  },
  {
    label: 'Công nợ quá hạn',
    description: 'Khoản thu chưa thanh toán đúng hạn',
    icon: AlertTriangle,
  },
  {
    label: 'Việc cần xử lý',
    description: 'Sự cố và hợp đồng cần được theo dõi',
    icon: FileClock,
  },
];

const setupLinks = [
  {
    href: '/admin/facilities',
    title: 'Cập nhật thông tin nhà/tòa nhà',
    description: 'Tên, địa chỉ và thông tin vận hành của tài sản.',
    icon: Building2,
  },
  {
    href: '/admin/rooms',
    title: 'Thiết lập căn/phòng',
    description: 'Thêm căn/phòng để theo dõi tình trạng cho thuê.',
    icon: Building2,
  },
  {
    href: '/admin/members',
    title: 'Mời thành viên',
    description: 'Cấp quyền cho quản lý, kế toán hoặc nhân viên.',
    icon: FileClock,
  },
  {
    href: '/admin/energy',
    title: 'Kết nối dữ liệu điện',
    description: 'Dữ liệu tiêu thụ chỉ xuất hiện khi đã được ghi nhận.',
    icon: Zap,
  },
];

function EmptyReport({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center px-6 py-8 text-center">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-paper text-muted">
        <CalendarDays className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="max-w-md text-sm font-medium text-charcoal">Chưa có dữ liệu báo cáo</p>
      <p className="mt-1 max-w-md text-xs leading-5 text-muted">{children}</p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Nhà / tòa nhà đang quản lý</p>
          <h1 className="mt-1 text-xl font-semibold text-charcoal">Tổng quan</h1>
          <p className="mt-1 text-sm text-muted">
            Theo dõi căn/phòng, thu tiền và vận hành trong một nơi.
          </p>
        </div>
        <div className="flex h-10 items-center gap-2 border border-border bg-white px-3 text-sm text-charcoal">
          <CalendarDays className="h-4 w-4 text-muted" aria-hidden="true" />
          <span className="capitalize">{reportMonth}</span>
        </div>
      </header>

      <section aria-label="Chỉ số chính" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, description, icon: Icon }) => (
          <article key={label} className="border border-border bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-muted">{label}</p>
              <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            </div>
            <p className="mt-4 text-2xl font-semibold tracking-tight text-charcoal">—</p>
            <p className="mt-2 text-xs leading-5 text-muted">{description}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <article className="border border-border bg-white">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-semibold text-charcoal">Thu tiền theo tháng</h2>
            <p className="mt-1 text-xs text-muted">Dự kiến và thực thu của nhà/tòa nhà này</p>
          </div>
          <EmptyReport>
            Biểu đồ sẽ hiển thị khi có dữ liệu hóa đơn và thanh toán thực tế.
          </EmptyReport>
        </article>

        <article className="border border-border bg-white">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-semibold text-charcoal">Tình trạng căn/phòng</h2>
            <p className="mt-1 text-xs text-muted">Tổng hợp trong nhà/tòa nhà đang quản lý</p>
          </div>
          <EmptyReport>
            Thêm căn/phòng để xem số đang thuê, còn trống hoặc bảo trì.
          </EmptyReport>
        </article>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <article className="border border-border bg-white">
          <div className="flex items-center gap-2 border-b border-border px-5 py-4">
            <Zap className="h-4 w-4 text-muted" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-charcoal">Tiêu thụ điện</h2>
              <p className="mt-1 text-xs text-muted">Chỉ hiển thị khi có dữ liệu công tơ</p>
            </div>
          </div>
          <EmptyReport>
            Chưa có số liệu điện được ghi nhận cho kỳ này.
          </EmptyReport>
        </article>

        <article className="border border-border bg-white">
          <div className="flex items-center gap-2 border-b border-border px-5 py-4">
            <AlertTriangle className="h-4 w-4 text-muted" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-charcoal">Việc cần theo dõi</h2>
              <p className="mt-1 text-xs text-muted">Công nợ, sự cố và hợp đồng sắp đến hạn</p>
            </div>
          </div>
          <EmptyReport>
            Các việc cần xử lý sẽ xuất hiện tại đây khi dữ liệu vận hành được kết nối.
          </EmptyReport>
        </article>
      </section>

      <section aria-labelledby="setup-heading" className="border border-border bg-white">
        <div className="border-b border-border px-5 py-4">
          <h2 id="setup-heading" className="font-semibold text-charcoal">Thiết lập quản lý</h2>
          <p className="mt-1 text-xs text-muted">Bắt đầu với đúng nhà/tòa nhà thuộc tài khoản của bạn.</p>
        </div>
        <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0 sm:divide-x">
          {setupLinks.map(({ href, title, description, icon: Icon }) => (
            <Link key={href} href={href} className="group flex items-start gap-3 p-5 hover:bg-paper">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-paper text-navy group-hover:bg-white">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2 text-sm font-medium text-charcoal">
                  {title}<ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted">{description}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
