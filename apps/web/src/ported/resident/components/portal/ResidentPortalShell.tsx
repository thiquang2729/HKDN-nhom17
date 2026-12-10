'use client';

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import Link from '@/ported/compat/link';
import { usePathname } from '@/ported/compat/navigation';
import {
  Home,
  Bell,
  MessageCircle,
  History,
  User,
  Megaphone,
  Wrench,
  FileDown,
} from 'lucide-react';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { useResidentLive, ResidentNoticesCard } from './resident-live-data';
import RoomChatWidget from '@/ported/RoomChatWidget';
import type { ApiInvoiceItem } from '@/features/admin/lib/billing-api';
import {
  loadResidentInvoices,
  loadSandbox,
  paymentMoney,
  testMethodLabel,
  type SandboxPayment,
} from '@/lib/payment-requests-api';
import {
  downloadResidentInvoicePdf,
  resolveResidentTenantId,
} from '@/ported/resident/lib/resident-api';

const historyLabels = {
  rent: 'Tiền phòng',
  electricity: 'Tiền điện',
  water: 'Tiền nước',
  service: 'Tiền dịch vụ',
  surcharge: 'Phụ phí',
} as const;
const historyDate = (value: string) =>
  new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const lastPayment = (invoice: ApiInvoiceItem) =>
  Math.max(0, ...invoice.payments.map((p) => Date.parse(p.receivedAt)));

function HistoryAmounts({ invoice }: { invoice: ApiInvoiceItem }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {Object.entries(historyLabels)
        .filter(
          ([kind]) =>
            kind === 'rent' ||
            kind === 'electricity' ||
            kind === 'water' ||
            invoice.lines.some((l) => l.kind === kind),
        )
        .map(([kind, label]) => (
          <div key={kind} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right tabular-nums">
              {paymentMoney(
                invoice.lines
                  .filter((l) => l.kind === kind)
                  .reduce((sum, l) => sum + l.amountVnd, 0),
              )}
            </dd>
          </div>
        ))}
      <div className="flex justify-between gap-3 border-t border-border pt-2 font-medium">
        <dt>Tổng hóa đơn</dt>
        <dd className="tabular-nums">{paymentMoney(invoice.currentTotalVnd)}</dd>
      </div>
    </dl>
  );
}

function ResidentPaymentHistory({ tenantId }: { tenantId: string }) {
  const [invoices, setInvoices] = useState<ApiInvoiceItem[]>([]);
  const [tests, setTests] = useState<SandboxPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [testError, setTestError] = useState('');
  const [revision, setRevision] = useState(0);
  const [period, setPeriod] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let running = false;
    const load = async () => {
      if (running) return;
      if (!tenantId) {
        setError('Không xác định được nhà trọ.');
        setLoading(false);
        return;
      }
      running = true;
      const [real, test] = await Promise.allSettled([
        loadResidentInvoices(tenantId),
        loadSandbox(tenantId),
      ]);
      if (!active) return;
      if (real.status === 'fulfilled') {
        setInvoices(real.value);
        setError('');
      } else {
        setError('Không tải được lịch sử hóa đơn.');
      }
      if (test.status === 'fulfilled') {
        setTests(test.value.rows.filter((row) => row.status === 'sandbox_paid'));
        setTestError('');
      } else {
        setTestError('Không tải được giao dịch TEST.');
      }
      setLoading(false);
      running = false;
    };
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 5000);
    window.addEventListener('focus', load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [tenantId, revision]);

  async function handleDownloadPdf(invoice: ApiInvoiceItem) {
    setDownloadingId(invoice.id);
    try {
      await downloadResidentInvoicePdf(
        tenantId,
        invoice.id,
        `hoa-don-${invoice.invoiceNumber || invoice.periodLabel}.pdf`,
      );
    } catch (e) {
      toast.add({
        title: 'Không tải được PDF hóa đơn',
        description: e instanceof Error ? e.message : 'Vui lòng thử lại sau.',
        type: 'error',
      });
    } finally {
      setDownloadingId(null);
    }
  }

  const paid = invoices
    .filter(
      (i) => i.paidVnd > 0 || i.payments.length > 0 || i.status === 'paid',
    )
    .sort(
      (a, b) =>
        lastPayment(b) - lastPayment(a) ||
        b.periodLabel.localeCompare(a.periodLabel),
    );
  const successfulTests = [...tests].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const testPeriod = (test: SandboxPayment) =>
    invoices.find((i) => i.id === test.invoiceId)?.periodLabel ?? '';
  const periods = [
    ...new Set(
      [...paid.map((i) => i.periodLabel), ...successfulTests.map(testPeriod)].filter(
        Boolean,
      ),
    ),
  ].sort((a, b) => b.localeCompare(a));
  const selectedPeriod = periods.includes(period) ? period : '';
  const visiblePaid = paid.filter(
    (i) => !selectedPeriod || i.periodLabel === selectedPeriod,
  );
  const visibleTests = successfulTests.filter(
    (test) => !selectedPeriod || testPeriod(test) === selectedPeriod,
  );
  const periodLabel = (value: string) =>
    /^\d{4}-\d{2}$/.test(value)
      ? `Tháng ${value.slice(5)}/${value.slice(0, 4)}`
      : value;

  if (loading) {
    return (
      <div role="status" aria-label="Đang tải lịch sử thanh toán" className="space-y-3">
        <Skeleton className="h-9 w-full" />
        {[0, 1, 2].map((i) => <div key={i} className="space-y-3 rounded-lg border border-border p-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-3 w-full" /></div>)}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {(error || testError) && (
        <div role="alert" className="text-sm text-red-700">
          <p>{error}</p>
          <p>{testError}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setLoading(true); setRevision((v) => v + 1); }}
          >
            Thử lại
          </Button>
        </div>
      )}
      <div className="space-y-1.5 rounded-md border border-border bg-white p-3">
        <label
          htmlFor="resident-history-period"
          className="block text-xs font-medium text-charcoal"
        >
          Lọc theo tháng
        </label>
        <select
          id="resident-history-period"
          value={selectedPeriod}
          onChange={(event) => setPeriod(event.target.value)}
          className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm text-charcoal focus-visible:outline-2 focus-visible:outline-navy"
        >
          <option value="">Tất cả các tháng</option>
          {periods.map((value) => (
            <option key={value} value={value}>
              {periodLabel(value)}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          {visiblePaid.length} hóa đơn đã thu
          {visibleTests.length > 0
            ? ` · ${visibleTests.length} giao dịch TEST`
            : ''}
        </p>
      </div>
      <div
        key={selectedPeriod}
        tabIndex={0}
        aria-label="Danh sách lịch sử thanh toán"
        className="max-h-[55dvh] min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-2 focus-visible:outline-navy"
      >
        <section aria-label="Thanh toán thật" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-navy">
              Thanh toán đã xác nhận
            </h3>
            <span className="text-xs text-muted-foreground">
              {visiblePaid.length} hóa đơn
            </span>
          </div>
          {!error && visiblePaid.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Chưa có khoản thanh toán nào được xác nhận trong kỳ đã chọn.
            </p>
          )}
          {visiblePaid.map((invoice) => (
            <article
              key={invoice.id}
              className="space-y-3 rounded-lg border border-border bg-white p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-semibold text-charcoal">
                    Hóa đơn {invoice.periodLabel}
                  </h4>
                  <p className="break-words text-xs text-muted-foreground">
                    Phòng {invoice.roomCode} · {invoice.invoiceNumber}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    invoice.status === 'void'
                      ? 'text-muted-foreground'
                      : invoice.outstandingVnd === 0
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                  }
                >
                  {invoice.status === 'void'
                    ? 'Đã hủy'
                    : invoice.outstandingVnd === 0
                      ? 'Đã thanh toán'
                      : 'Đóng một phần'}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">Chi tiết hóa đơn</p>
              <HistoryAmounts invoice={invoice} />
              <div className="space-y-1 rounded-md bg-slate-50 p-2 text-sm">
                <div className="flex justify-between gap-2 font-semibold text-emerald-700">
                  <span>Đã thu</span>
                  <span className="tabular-nums">
                    {paymentMoney(invoice.paidVnd)}
                  </span>
                </div>
                {invoice.outstandingVnd > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Còn nợ</span>
                    <span className="tabular-nums">
                      {paymentMoney(invoice.outstandingVnd)}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  isDisabled={downloadingId === invoice.id}
                  onClick={() => void handleDownloadPdf(invoice)}
                >
                  {downloadingId === invoice.id ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <FileDown className="h-3.5 w-3.5" data-icon="inline-start" />
                  )}
                  Tải PDF
                </Button>
              </div>
              {invoice.payments.length > 0 && (
                <div className="divide-y divide-border">
                  <p className="pb-1 text-xs font-medium text-muted-foreground">
                    Các lần đóng tiền
                  </p>
                  {[...invoice.payments]
                    .sort(
                      (a, b) =>
                        Date.parse(b.receivedAt) - Date.parse(a.receivedAt),
                    )
                    .map((payment) => (
                      <div
                        key={payment.id}
                        className="flex justify-between gap-2 py-2 text-xs"
                      >
                        <div>
                          <p>
                            {payment.channel === 'cash'
                              ? 'Tiền mặt'
                              : 'Chuyển khoản'}
                          </p>
                          <p className="text-muted-foreground">
                            {historyDate(payment.receivedAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold tabular-nums">
                            {paymentMoney(payment.amountVnd)}
                          </p>
                          {payment.allocatedVnd !== payment.amountVnd && (
                            <p className="text-muted-foreground">
                              Gạch nợ: {paymentMoney(payment.allocatedVnd)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </article>
          ))}
        </section>
        {visibleTests.length > 0 && (
          <section
            aria-label="Giao dịch thử"
            className="space-y-3 border-t border-border pt-4"
          >
            <h3 className="text-sm font-semibold text-navy">
              Thanh toán thử (TEST)
            </h3>
            <p className="text-xs text-muted-foreground">
              Không dùng tiền thật và không giảm công nợ thật.
            </p>
            {visibleTests.map((test) => {
              const invoice = invoices.find((i) => i.id === test.invoiceId);
              return (
                <article
                  key={test.id}
                  className="space-y-2 rounded-lg border border-border p-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold">
                        {invoice
                          ? `Hóa đơn ${invoice.periodLabel}`
                          : 'Giao dịch thử'}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {invoice
                          ? `Phòng ${invoice.roomCode} · ${invoice.invoiceNumber}`
                          : ''}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-blue-200 bg-blue-50 text-blue-800"
                    >
                      TEST
                    </Badge>
                  </div>
                  <p>{testMethodLabel(test.channel)} · Thành công</p>
                  <p className="text-xs text-muted-foreground">
                    Tạo lúc: {historyDate(test.createdAt)}
                  </p>
                  {invoice && (
                    <>
                      <p className="text-xs text-muted-foreground">
                        Chi tiết hóa đơn
                      </p>
                      <HistoryAmounts invoice={invoice} />
                    </>
                  )}
                  <div className="flex justify-between gap-2 border-t border-border pt-2 font-semibold">
                    <span>Số tiền thử</span>
                    <span className="tabular-nums">
                      {paymentMoney(test.amountVnd)}
                    </span>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}

export function ResidentPortalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const navigate = useNavigate();
  const user = usePortalSession();
  const { unreadCount } = useResidentLive();
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const tenantId = resolveResidentTenantId(user);
  const profileUrl = '/resident/account';

  const pageTitle = pathname.startsWith('/resident/notices')
    ? 'Bảng tin'
    : pathname.startsWith('/resident/tickets')
      ? 'Sửa chữa'
      : pathname.startsWith('/resident/account')
        ? 'Tài khoản'
        : pathname.startsWith('/chat')
          ? 'Trò chuyện'
          : pathname.startsWith('/energy')
            ? 'Năng lượng'
            : pathname.startsWith('/invoices')
              ? 'Hóa đơn'
              : pathname.startsWith('/contracts')
                ? 'Hợp đồng'
                : 'Trang chủ';

  const navItems = [
    {
      href: '/resident',
      label: 'Trang chủ',
      icon: Home,
      active: pathname === '/resident',
      badge: 0,
    },
    {
      href: '/resident/notices',
      label: 'Bảng tin',
      icon: Megaphone,
      active: pathname.startsWith('/resident/notices'),
      badge: unreadCount,
    },
    {
      href: '/resident/tickets',
      label: 'Sửa chữa',
      icon: Wrench,
      active: pathname.startsWith('/resident/tickets'),
      badge: 0,
    },
    {
      href: profileUrl,
      label: 'Tài khoản',
      icon: User,
      active: pathname.startsWith('/resident/account'),
      badge: 0,
    },
  ];

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col border-x border-border bg-slate-50 shadow-sm lg:max-w-none lg:border-x-0 lg:shadow-none">
      <header className="sticky top-0 z-40 shrink-0 bg-primary text-primary-foreground shadow-sm">
        <div className="relative mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 lg:h-16 lg:px-6">
          <Link
            href="/resident"
            className="flex min-w-0 items-center gap-2 rounded-sm pr-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white lg:hidden"
            aria-label="Về trang chủ cư dân"
          >
            <img
              src="/app-icon.png"
              alt="HKDN"
              className="size-7 shrink-0 rounded-md object-contain"
            />
            <h1 className="truncate text-sm font-semibold tracking-tight text-white lg:text-base">
              {pageTitle}
            </h1>
          </Link>

          <Link
            href="/resident"
            className={`hidden items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors lg:inline-flex ${
              pathname === '/resident'
                ? 'bg-white/15 text-white'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
            aria-current={pathname === '/resident' ? 'page' : undefined}
          >
            <img
              src="/app-icon.png"
              alt="HKDN"
              className="size-7 shrink-0 rounded-md object-contain"
            />
            <span>Trang chủ</span>
          </Link>

          {/* Thanh điều hướng ngang cho Desktop (>= lg) */}
          <nav
            aria-label="Điều hướng cư dân desktop"
            className="hidden items-center gap-1 lg:absolute lg:left-1/2 lg:flex lg:-translate-x-1/2"
          >
            {navItems.filter(({ href }) => href !== profileUrl && href !== '/resident').map(({ href, label, icon: Icon, active, badge }) => (
              <Link
                key={label}
                href={href}
                className={`relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="min-w-5 rounded-full bg-rose-500 px-1.5 text-center text-[10px] font-semibold leading-5 text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1 lg:ml-auto">
            <button
              type="button"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              aria-label={`Thông báo, ${unreadCount} chưa đọc`}
              aria-expanded={noticesOpen}
              onClick={() => setNoticesOpen((v) => !v)}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-rose-500 px-1 text-[9px] font-semibold text-white ring-2 ring-primary">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event('hkdn:open-room-chat'))
              }
              aria-label={`Chat với chủ nhà, ${chatUnread} tin chưa đọc`}
              title="Chat với chủ nhà"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <MessageCircle className="h-4 w-4" />
              {chatUnread > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-rose-500 px-1 text-[9px] font-semibold text-white ring-2 ring-primary">
                  {chatUnread}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Lịch sử thanh toán"
              title="Lịch sử thanh toán"
              aria-expanded={historyOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <History className="h-4 w-4" />
            </button>
            <Link
              href={profileUrl}
              aria-label="Mở hồ sơ cá nhân"
              className="ml-0.5 flex items-center gap-2 rounded-full pr-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white lg:rounded-lg lg:px-2 lg:py-1 lg:hover:bg-white/10"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  className="h-7 w-7 rounded-full object-cover ring-2 ring-white/40"
                />
              ) : (
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-white ring-1 ring-white/30"
                  title="Tài khoản cá nhân"
                >
                  <User className="h-4 w-4" />
                </div>
              )}
              <span className="hidden max-w-32 truncate text-xs font-medium text-white lg:inline">
                {user.displayName}
              </span>
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 overflow-auto bg-slate-50/90 p-4 lg:px-6 lg:py-6">
        {children}
      </main>
      <nav
        aria-label="Điều hướng cư dân"
        className="sticky bottom-0 z-40 grid shrink-0 grid-cols-4 border-t border-border bg-white/95 px-2 py-1.5 text-center text-[11px] backdrop-blur-md shadow-[0_-2px_10px_rgba(24,54,76,0.06)] lg:hidden"
      >
        {navItems.map(({ href, label, icon: Icon, active, badge }) => (
          <Link
            key={label}
            href={href}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
              active
                ? 'bg-primary/10 font-semibold text-primary'
                : 'text-muted-foreground hover:bg-slate-100 hover:text-foreground'
            }`}
          >
            <span className="relative">
              <Icon
                className={`h-4 w-4 ${
                  active
                    ? 'stroke-[2.2] text-primary'
                    : 'text-muted-foreground'
                }`}
              />
              {badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-rose-500 px-1 text-[9px] font-semibold leading-4 text-white">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <Dialog open={noticesOpen} onOpenChange={setNoticesOpen}>
        <DialogHeader>
          <DialogTitle>Thông báo</DialogTitle>
          <DialogDescription>
            Thông báo của chủ trọ và hóa đơn của bạn
          </DialogDescription>
        </DialogHeader>
        <ResidentNoticesCard
          onViewAll={() => {
            setNoticesOpen(false);
            navigate('/resident/notices');
          }}
        />
      </Dialog>
      <Dialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        className="max-h-[90dvh] max-w-[26rem] [&>[data-slot=dialog]]:gap-3 [&>[data-slot=dialog]]:p-4"
      >
        <DialogHeader>
          <DialogTitle>Lịch sử thanh toán</DialogTitle>
          <DialogDescription>
            Tiền phòng, điện nước và các khoản đã đóng của bạn.
          </DialogDescription>
        </DialogHeader>
        {historyOpen && (
          <ResidentPaymentHistory key={tenantId} tenantId={tenantId} />
        )}
      </Dialog>
      <RoomChatWidget
        resident
        initialTenantId={tenantId}
        onUnreadChange={setChatUnread}
      />
    </div>
  );
}
