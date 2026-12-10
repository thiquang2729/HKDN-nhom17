import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileDown,
  QrCode,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { ResidentCardSkeleton } from '@/ported/components/page-skeleton';
import { Spinner } from '@/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { toast } from '@/components/ui/toast';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import type { PortalUser } from '@/ported/resident/lib/portal-auth';
import type { ApiInvoiceItem } from '@/features/admin/lib/billing-api';
import {
  createApiPayPayment,
  loadApiPayInvoiceStatus,
  loadApiPayStatus,
  loadResidentInvoices,
  loadResidentRequests,
  paymentApi,
  paymentMoney,
  type ApiPayPaymentSession,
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
  const [paymentMethod, setPaymentMethod] = useState<'bank_apipay' | 'cash'>('bank_apipay');
  const [apiPayEnabled, setApiPayEnabled] = useState(false);
  const [apiPayMaxAmountVnd, setApiPayMaxAmountVnd] = useState(300_000_000);
  const [apiPaySession, setApiPaySession] = useState<ApiPayPaymentSession | null>(null);
  const [apiPaySettled, setApiPaySettled] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [month, setMonth] = useState(currentMonth);
  const [formError, setFormError] = useState('');
  const [previewEvidence, setPreviewEvidence] =
    useState<PreviewEvidenceItem | null>(null);
  const initialOutstandingRef = useRef<number>(0);

  const load = useCallback(async () => {
    try {
      setMonth(currentMonth());
      if (!tenantId) throw new Error('Không xác định được nhà trọ.');
      const [items, reqs, apiPayStatus] = await Promise.all([
        loadResidentInvoices(tenantId),
        loadResidentRequests(tenantId),
        loadApiPayStatus(tenantId).catch(() => ({ enabled: false, maxAmountVnd: 300_000_000 })),
      ]);
      setInvoices(items.filter((i) => i.status !== 'void'));
      setRequests(reqs);
      setApiPayEnabled(apiPayStatus.enabled);
      setApiPayMaxAmountVnd(apiPayStatus.maxAmountVnd);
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

  const unpaid = invoices.filter(
    (i) => i.outstandingVnd > 0 && !isFuture(i, month),
  );
  const invoice =
    unpaid.find((i) => i.id === selected) ??
    unpaid.find((i) => i.periodLabel === month) ??
    unpaid[0];
  const future = Boolean(invoice && isFuture(invoice, month));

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
    setAmount(String(Math.min(invoice.outstandingVnd, apiPayEnabled ? apiPayMaxAmountVnd : invoice.outstandingVnd)));
    setPaymentMethod(apiPayEnabled ? 'bank_apipay' : 'cash');
    setApiPaySession(null);
    setApiPaySettled(false);
    initialOutstandingRef.current = invoice.outstandingVnd;
    setFormError('');
    setOpen(true);
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.add({ title: `Đã sao chép ${label}`, type: 'success' });
    } catch {
      toast.add({ title: `Không sao chép được ${label}`, type: 'error' });
    }
  }

  async function createQrSession(forceNew = false) {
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
      const maxAllowed = Math.min(invoice.outstandingVnd, apiPayMaxAmountVnd);
      if (!Number.isSafeInteger(value) || value <= 0 || value > maxAllowed) {
        throw new Error(
          `Số tiền phải từ 1 đ đến ${paymentMoney(maxAllowed)}.`,
        );
      }
      const session = await createApiPayPayment(tenantId, invoice.id, value, forceNew);
      setApiPaySession(session);
      setApiPaySettled(session.status === 'completed');
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Không tạo được mã thanh toán VietQR.',
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (
      !open ||
      paymentMethod !== 'bank_apipay' ||
      !apiPaySession ||
      apiPaySettled ||
      apiPaySession.status !== 'awaiting_bank' ||
      !tenantId ||
      !selected
    ) {
      return;
    }
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await loadApiPayInvoiceStatus(tenantId, selected);
        if (cancelled) return;
        const settled =
          res.paymentRequest?.id === apiPaySession.id &&
          res.paymentRequest.status === 'completed'
            ? true
            : res.invoice.outstandingVnd < initialOutstandingRef.current;
        if (settled) {
          setApiPaySettled(true);
          if (res.paymentRequest) {
            setApiPaySession(res.paymentRequest);
          }
          toast.add({
            title: 'Đã nhận thanh toán chuyển khoản',
            description: `Hóa đơn ${res.invoice.invoiceNumber} đã được cập nhật tự động.`,
            type: 'success',
          });
          await load();
        }
      } catch {
        // Ignore transient polling errors; next tick will retry.
      }
    };
    const timer = window.setInterval(() => void poll(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, paymentMethod, apiPaySession, apiPaySettled, tenantId, selected, load]);

  async function submit() {
    if (paymentMethod === 'bank_apipay') {
      await createQrSession(false);
      return;
    }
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

  if (loading) return <div role="status" aria-label="Đang tải hóa đơn"><ResidentCardSkeleton rows={5} large /></div>;
  if (!error && !invoice) return null;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-white p-4 shadow-xs">
      {error && (
        <div role="alert" className="text-sm text-red-700">
          {error}{' '}
          <Button size="sm" variant="outline" onClick={() => { setLoading(true); void load(); }}>
            Thử lại
          </Button>
        </div>
      )}
      {unpaid.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm font-medium text-blue-800">
          <Bell className="h-4 w-4 shrink-0" />
          Bạn có {unpaid.length} hóa đơn cần thanh toán.
        </div>
      )}
      {invoice && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-charcoal">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <Receipt className="h-4 w-4" />
              </span>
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
          {invoice.lines.some((l) => l.meterEvidence) && (
            <div className="space-y-2 rounded-lg border border-border bg-slate-50/70 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
                <Camera className="h-3.5 w-3.5 text-primary" />
                Chỉ số &amp; ảnh chụp công tơ kỳ {invoice.periodLabel}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {invoice.lines
                  .filter((l) => l.meterEvidence !== null)
                  .map((l) => {
                    const ev = l.meterEvidence!;
                    const utilityName =
                      ev.utility === 'electricity' ? 'Công tơ điện' : 'Công tơ nước';
                    return (
                      <div
                        key={l.id}
                        className="flex items-center gap-2.5 rounded-lg border border-border bg-white p-2 text-xs"
                      >
                        {ev.evidencePreviewUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewEvidence({
                                code: ev.evidenceCode,
                                title: `${utilityName} · ${invoice.periodLabel}`,
                                subtitle: `Cũ ${ev.previousValue} → mới ${ev.currentValue} (${ev.consumption} ${ev.unit})`,
                                previewUrl: ev.evidencePreviewUrl ?? undefined,
                                mediaKind: 'image',
                              })
                            }
                            className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-slate-100"
                            title="Xem ảnh công tơ"
                          >
                            <img
                              src={ev.evidencePreviewUrl}
                              alt={utilityName}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-100 text-muted-foreground">
                            <Camera className="h-4 w-4" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-charcoal">
                            {utilityName}
                          </p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {ev.previousValue} → {ev.currentValue} ({ev.consumption}{' '}
                            {ev.unit})
                          </p>
                          {ev.evidencePreviewUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewEvidence({
                                  code: ev.evidenceCode,
                                  title: `${utilityName} · ${invoice.periodLabel}`,
                                  subtitle: `Cũ ${ev.previousValue} → mới ${ev.currentValue} (${ev.consumption} ${ev.unit})`,
                                  previewUrl: ev.evidencePreviewUrl ?? undefined,
                                  mediaKind: 'image',
                                })
                              }
                              className="mt-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              Xem ảnh chụp
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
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
                    {p.channel === 'cash'
                      ? 'Tiền mặt'
                      : p.channel === 'bank_apipay'
                        ? 'Chuyển khoản ApiPay'
                        : 'Chuyển khoản'}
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
          if (!busy) {
            setOpen(v);
            if (!v) {
              setApiPaySession(null);
              setApiPaySettled(false);
            }
          }
        }}
        className="max-w-[28rem]"
      >
        <DialogHeader>
          <DialogTitle>Thanh toán hóa đơn</DialogTitle>
          <DialogDescription>
            Hóa đơn {invoice?.periodLabel} · Phòng {invoice?.roomCode}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-charcoal">
          <div className="flex items-baseline justify-between rounded-lg bg-slate-100 px-3 py-2.5">
            <span className="text-xs text-muted-foreground">Còn phải thanh toán</span>
            <span className="text-xl font-semibold tabular-nums text-navy">
              {paymentMoney(invoice?.outstandingVnd ?? 0)}
            </span>
          </div>

          {!apiPaySettled && (
            <ToggleGroup
              variant="outline"
              spacing={0}
              className="grid w-full grid-cols-2"
              value={[paymentMethod]}
              onValueChange={(values) => {
                const next = values[0] as 'bank_apipay' | 'cash' | undefined;
                if (!next || busy) return;
                setPaymentMethod(next);
                setFormError('');
                if (next === 'cash') {
                  setApiPaySession(null);
                }
              }}
            >
              <ToggleGroupItem
                value="bank_apipay"
                disabled={!apiPayEnabled}
                className="w-full justify-center gap-1.5"
              >
                <QrCode className="h-4 w-4" />
                Chuyển khoản QR
              </ToggleGroupItem>
              <ToggleGroupItem
                value="cash"
                className="w-full justify-center gap-1.5"
              >
                <Wallet className="h-4 w-4" />
                Tiền mặt
              </ToggleGroupItem>
            </ToggleGroup>
          )}

          {paymentMethod === 'bank_apipay' && apiPaySettled ? (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-700" />
              <p className="text-sm font-semibold text-emerald-900">
                Thanh toán thành công
              </p>
              <p className="text-xs text-emerald-800">
                Hệ thống đã tự động ghi nhận giao dịch và cập nhật công nợ hóa đơn.
              </p>
              <Button
                type="button"
                className="w-full"
                onClick={() => setOpen(false)}
              >
                Đóng
              </Button>
            </div>
          ) : paymentMethod === 'bank_apipay' && apiPaySession ? (
            <div className="space-y-3">
              {apiPaySession.qrUrl && (
                <div className="flex flex-col items-center rounded-lg border border-border bg-white p-3">
                  <img
                    src={apiPaySession.qrUrl}
                    alt={`Mã VietQR thanh toán ${invoice?.invoiceNumber ?? ''}`}
                    className="h-52 w-52 object-contain"
                  />
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Spinner className="h-3.5 w-3.5" />
                    <span>Đang chờ nhận tiền tự động...</span>
                  </div>
                </div>
              )}

              <div className="divide-y divide-border rounded-lg border border-border bg-slate-50/70 text-xs">
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-muted-foreground">Ngân hàng</span>
                  <strong className="text-charcoal">{apiPaySession.bankCode}</strong>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-muted-foreground">Số tài khoản</span>
                  <div className="flex items-center gap-1.5">
                    <strong className="tabular-nums text-charcoal">
                      {apiPaySession.accountNumber}
                    </strong>
                    {apiPaySession.accountNumber && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          void copyText(apiPaySession.accountNumber!, 'số tài khoản')
                        }
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-muted-foreground">Số tiền</span>
                  <strong className="tabular-nums text-navy">
                    {paymentMoney(apiPaySession.amountVnd)}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-muted-foreground">Nội dung CK</span>
                  <div className="flex items-center gap-1.5">
                    <strong className="font-mono text-charcoal">
                      {apiPaySession.transferContent}
                    </strong>
                    {apiPaySession.transferContent && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          void copyText(
                            apiPaySession.transferContent!,
                            'nội dung chuyển khoản',
                          )
                        }
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-sm text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {apiPaySession.payUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() =>
                      window.open(apiPaySession.payUrl!, '_blank', 'noopener,noreferrer')
                    }
                  >
                    <ExternalLink className="h-4 w-4" data-icon="inline-start" />
                    Mở trang ApiPay
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  isDisabled={busy}
                  onClick={() => {
                    setApiPaySession(null);
                    setFormError('');
                  }}
                >
                  <RefreshCw className="h-4 w-4" data-icon="inline-start" />
                  Đổi số tiền
                </Button>
              </div>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <label className="block text-sm">
                Số tiền (VND)
                <input
                  type="number"
                  min="1"
                  max={
                    paymentMethod === 'bank_apipay'
                      ? Math.min(invoice?.outstandingVnd ?? 0, apiPayMaxAmountVnd)
                      : invoice?.outstandingVnd
                  }
                  step="1"
                  required
                  className="mt-1 w-full rounded-md border border-border bg-white p-2.5 tabular-nums text-charcoal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={busy}
                />
              </label>
              {paymentMethod === 'cash' ? (
                <p className="rounded-md bg-slate-50 p-3 text-xs text-muted-foreground">
                  Giao tiền mặt trực tiếp cho chủ trọ. Hóa đơn chỉ cập nhật sau khi chủ trọ xác nhận đã nhận tiền.
                </p>
              ) : (
                <p className="rounded-md bg-slate-50 p-3 text-xs text-muted-foreground">
                  Quét mã VietQR bằng ứng dụng ngân hàng. Giữ nguyên nội dung chuyển khoản để hệ thống tự động gạch nợ.
                </p>
              )}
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
                  invoice.outstandingVnd <= 0 ||
                  (paymentMethod === 'bank_apipay' && !apiPayEnabled)
                }
                className="w-full"
              >
                {busy && <Spinner data-icon="inline-start" />}
                {busy
                  ? 'Đang xử lý...'
                  : paymentMethod === 'bank_apipay'
                    ? 'Tạo mã QR thanh toán'
                    : 'Gửi yêu cầu xác nhận'}
              </Button>
            </form>
          )}
        </div>
      </Dialog>
      <EvidencePreviewDialog
        item={previewEvidence}
        onOpenChange={(v) => {
          if (!v) setPreviewEvidence(null);
        }}
      />
    </section>
  );
}
