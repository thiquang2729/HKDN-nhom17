import { useCallback, useEffect, useState } from 'react';
import { Bell, FileDown, Receipt, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import type { PortalUser } from '@/ported/resident/lib/portal-auth';
import type { ApiInvoiceItem } from '@/features/admin/lib/billing-api';
import {
  loadResidentInvoices,
  loadResidentRequests,
  paymentApi,
  paymentMoney,
  type PaymentRequest,
} from '@/lib/payment-requests-api';
import {
  downloadResidentInvoicePdf,
  resolveResidentTenantId,
} from '@/ported/resident/lib/resident-api';

const labels = {
  rent: 'Tiền thuê phòng',
  electricity: 'Tiền điện',
  water: 'Tiền nước',
  service: 'Tiền dịch vụ',
  surcharge: 'Phụ phí',
} as const;
const date = (v: string) => new Date(v).toLocaleDateString('vi-VN');
const currentMonth = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
const isFuture = (i: ApiInvoiceItem, month: string) =>
  /^\d{4}-\d{2}$/.test(i.periodLabel) && i.periodLabel > month;

export function ResidentInvoiceCard({ user }: { user: PortalUser }) {
  const tenantId = resolveResidentTenantId(user);
  const [invoices, setInvoices] = useState<ApiInvoiceItem[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [issueError, setIssueError] = useState('');
  const [month, setMonth] = useState(currentMonth);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    try {
      setMonth(currentMonth());
      if (!tenantId) throw new Error('Không xác định được nhà trọ.');
      const [items, reqs] = await Promise.all([
        loadResidentInvoices(tenantId),
        loadResidentRequests(tenantId),
      ]);
      setInvoices(items.filter((i) => i.status !== 'void'));
      setRequests(reqs);
      setError('');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không tải được hóa đơn.',
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    const focus = () => void load();
    window.addEventListener('focus', focus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', focus);
    };
  }, [load]);

  const currentInvoices = invoices.filter((i) => i.periodLabel === month);
  const unpaid = invoices.filter(
    (i) => i.outstandingVnd > 0 && !isFuture(i, month),
  );
  const invoice =
    unpaid.find((i) => i.id === selected) ??
    unpaid.find((i) => i.periodLabel === month) ??
    unpaid[0];
  const future = Boolean(invoice && isFuture(invoice, month));
  const monthPaid =
    currentInvoices.length > 0 &&
    currentInvoices.every((i) => i.outstandingVnd === 0);

  async function issueCurrent() {
    setIssuing(true);
    setIssueError('');
    try {
      const response = await paymentApi<{
        issued: ApiInvoiceItem[];
        skippedPendingMeter: unknown[];
      }>(tenantId, '/me/resident/invoices/current', { method: 'POST' });
      setSelected(response.issued[0]?.id ?? '');
      await load();
      if (response.skippedPendingMeter.length) {
        setIssueError(
          'Một số phòng chưa đủ chỉ số điện nước để lập hóa đơn.',
        );
      }
    } catch (e) {
      setIssueError(
        e instanceof Error
          ? e.message
          : 'Không lập được hóa đơn tháng này.',
      );
    } finally {
      setIssuing(false);
    }
  }

  async function handleDownloadPdf() {
    if (!invoice || downloadingPdf) return;
    setDownloadingPdf(true);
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
      setDownloadingPdf(false);
    }
  }

  const pending = requests.find(
    (r) => r.invoiceId === invoice?.id && r.status === 'pending',
  );
  const latest = requests.find((r) => r.invoiceId === invoice?.id);
  const rejected = latest?.status === 'rejected' ? latest : null;

  function startPayment() {
    if (!invoice) return;
    setSelected(invoice.id);
    setAmount(String(invoice.outstandingVnd));
    setFormError('');
    setOpen(true);
  }

  async function submit() {
    if (
      !invoice ||
      invoice.id !== selected ||
      busy ||
      future ||
      invoice.outstandingVnd <= 0 ||
      pending ||
      error
    ) {
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      const value = Number(amount);
      if (
        !Number.isSafeInteger(value) ||
        value <= 0 ||
        value > invoice.outstandingVnd
      ) {
        throw new Error('Số tiền phải từ 1 đồng đến số tiền còn nợ.');
      }
      await paymentApi(
        tenantId,
        `/me/resident/invoices/${invoice.id}/payment-requests`,
        {
          method: 'POST',
          body: JSON.stringify({ channel: 'cash', amountVnd: value }),
        },
      );
      setOpen(false);
      await load();
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Không gửi được yêu cầu.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Skeleton className="h-64 w-full" />;
  if (!error && monthPaid && unpaid.length === 0) return null;

  return (
    <section className="space-y-3 rounded-lg border border-border bg-white p-5 shadow-sm">
      {error && (
        <div role="alert" className="text-sm text-red-700">
          {error}{' '}
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Thử lại
          </Button>
        </div>
      )}
      <div className="space-y-2 rounded-md border border-border bg-slate-50 p-3">
        <p className="text-sm font-semibold text-charcoal">
          Kỳ thanh toán tháng {month.slice(5)}/{month.slice(0, 4)}
        </p>
        {monthPaid ? (
          <p className="text-sm text-emerald-700">
            Đã đóng đủ tháng này. Kỳ mới mở từ ngày 01 tháng sau.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Có thể đóng bất cứ ngày nào trong tháng sau khi chủ trọ chốt đủ
            điện, nước.
          </p>
        )}
        {!currentInvoices.length && (
          <Button
            className="w-full"
            isDisabled={issuing || Boolean(error)}
            onClick={() => void issueCurrent()}
          >
            {issuing ? 'Đang lập hóa đơn...' : 'Lập hóa đơn tháng này'}
          </Button>
        )}
        {issueError && (
          <p role="alert" className="text-sm text-red-700">
            {issueError}
          </p>
        )}
      </div>
      {unpaid.length > 0 && (
        <div className="flex items-center gap-2 rounded-md bg-blue-50 p-3 text-sm text-blue-800">
          <Bell className="h-4 w-4 shrink-0" />
          Bạn có {unpaid.length} hóa đơn cần thanh toán.
        </div>
      )}
      {!invoice ? (
        <p className="text-sm text-muted-foreground">
          Chưa có hóa đơn được chủ trọ phát hành.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-charcoal">
              <Receipt className="h-5 w-5" />
              Hóa đơn {invoice.periodLabel}
            </h2>
            <Badge
              variant={
                invoice.outstandingVnd === 0
                  ? 'secondary'
                  : invoice.status === 'overdue'
                    ? 'destructive'
                    : 'outline'
              }
            >
              {invoice.outstandingVnd === 0
                ? 'Đã thanh toán'
                : pending
                  ? 'Chờ xác nhận'
                  : invoice.status === 'overdue'
                    ? 'Quá hạn'
                    : invoice.paidVnd > 0
                      ? 'Đã đóng một phần'
                      : 'Chưa thanh toán'}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <p className="tabular-nums">
              Phòng {invoice.roomCode} · Hạn đóng {date(invoice.dueOn)}
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                isDisabled={downloadingPdf}
                onClick={() => void handleDownloadPdf()}
              >
                {downloadingPdf ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" data-icon="inline-start" />
                )}
                Tải PDF
              </Button>
              <select
                aria-label="Chọn hóa đơn"
                className="rounded border border-border bg-white p-1 text-charcoal"
                value={invoice.id}
                onChange={(e) => {
                  setOpen(false);
                  setSelected(e.target.value);
                }}
                disabled={open && invoice.id === selected}
              >
                {unpaid.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.periodLabel} · {i.roomCode}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <dl className="space-y-3 border-y border-border py-4 text-sm">
            {Object.entries(labels)
              .filter(
                ([key]) =>
                  key !== 'surcharge' ||
                  invoice.lines.some((l) => l.kind === key),
              )
              .map(([key, label]) => (
                <div key={key} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">
                    {label}
                    {key === 'rent' &&
                      invoice.lines
                        .find((l) => l.kind === 'rent')
                        ?.unitLabel.match(/\d+\/\d+/) && (
                        <span className="block text-xs">
                          (
                          {
                            invoice.lines.find((l) => l.kind === 'rent')
                              ?.unitLabel
                          }
                          )
                        </span>
                      )}
                  </dt>
                  <dd className="font-medium tabular-nums text-charcoal">
                    {paymentMoney(
                      invoice.lines
                        .filter((l) => l.kind === key)
                        .reduce((sum, l) => sum + l.amountVnd, 0),
                    )}
                  </dd>
                </div>
              ))}
            <div className="flex justify-between font-medium text-charcoal">
              <dt>Tổng hóa đơn</dt>
              <dd className="tabular-nums">
                {paymentMoney(invoice.currentTotalVnd)}
              </dd>
            </div>
            {invoice.paidVnd > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Đã thu</dt>
                <dd className="tabular-nums">{paymentMoney(invoice.paidVnd)}</dd>
              </div>
            )}
          </dl>
          <p className="text-sm text-muted-foreground">
            Tổng tiền cần thanh toán
          </p>
          <p className="text-3xl font-semibold tabular-nums text-navy">
            {paymentMoney(invoice.outstandingVnd)}
          </p>
          {pending && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              Đã gửi yêu cầu {paymentMoney(pending.amountVnd)}. Chờ chủ trọ kiểm
              tra và xác nhận đã nhận tiền.
            </p>
          )}
          {!pending && rejected && invoice.outstandingVnd > 0 && (
            <p className="text-sm text-red-700">
              Yêu cầu trước bị từ chối: {rejected.decisionNote}
            </p>
          )}
          {future && (
            <p className="rounded bg-slate-50 p-3 text-sm text-muted-foreground">
              Chưa đến tháng thanh toán hóa đơn này.
            </p>
          )}
          {invoice.outstandingVnd > 0 && !pending && !future && (
            <Button
              className="w-full"
              isDisabled={Boolean(error)}
              onClick={startPayment}
            >
              Thanh toán
            </Button>
          )}
          {invoice.payments.length > 0 && (
            <div className="border-t pt-3 text-sm">
              <h3 className="font-medium text-charcoal">Lịch sử đã xác nhận</h3>
              {invoice.payments.map((p) => (
                <p
                  className="mt-2 flex justify-between text-xs text-muted-foreground"
                  key={p.id}
                >
                  <span>
                    {date(p.receivedAt)} ·{' '}
                    {p.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}
                  </span>
                  <strong className="tabular-nums text-charcoal">
                    {paymentMoney(p.amountVnd)}
                  </strong>
                </p>
              ))}
            </div>
          )}
        </>
      )}
      <Dialog
        open={open && invoice?.id === selected}
        onOpenChange={(v) => {
          if (!busy) setOpen(v);
        }}
        className="max-w-[26rem]"
      >
        <DialogHeader>
          <DialogTitle>Thanh toán hóa đơn</DialogTitle>
          <DialogDescription>
            Chủ trọ xác nhận sau khi thực nhận tiền.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4 text-charcoal"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="rounded-lg bg-slate-100 p-3">
            <p className="text-xs text-muted-foreground">
              Hóa đơn {invoice?.periodLabel} · Phòng {invoice?.roomCode}
            </p>
            <p className="mt-1 text-sm">Số tiền cần thanh toán</p>
            <p className="text-2xl font-semibold tabular-nums text-navy">
              {paymentMoney(invoice?.outstandingVnd ?? 0)}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-blue-600 bg-blue-50 p-3">
            <Wallet className="h-6 w-6 shrink-0 text-navy" />
            <div>
              <strong className="block text-sm">Tiền mặt</strong>
              <p className="text-xs text-muted-foreground">
                Giao tiền trực tiếp cho chủ trọ.
              </p>
            </div>
          </div>
          <label className="block text-sm">
            Số tiền (VND)
            <input
              type="number"
              min="1"
              max={invoice?.outstandingVnd}
              step="1"
              required
              className="mt-1 w-full rounded-md border border-border bg-white p-2.5 text-charcoal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={busy}
            />
          </label>
          <p className="rounded-md bg-slate-50 p-3 text-sm text-muted-foreground">
            Gửi yêu cầu xác nhận sau khi giao tiền. Hóa đơn chỉ được cập nhật
            khi chủ trọ xác nhận đã nhận tiền.
          </p>
          {formError && (
            <p role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}
          <Button
            type="submit"
            isDisabled={
              busy ||
              future ||
              Boolean(pending) ||
              Boolean(error) ||
              !invoice ||
              invoice.outstandingVnd <= 0
            }
            className="w-full"
          >
            {busy ? 'Đang xử lý...' : 'Gửi yêu cầu xác nhận'}
          </Button>
        </form>
      </Dialog>
    </section>
  );
}
