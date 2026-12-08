'use client';

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  FileText,
  Home,
  MapPin,
  Printer,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { ResidentUsageCard } from '@/ported/resident/components/portal/resident-live-data';
import { ResidentInvoiceCard } from '@/ported/resident/components/portal/resident-invoice-card';
import {
  fetchResidentDashboard,
  money as formatMoney,
  dateLabel as formatDate,
  type ResidentDashboard as ResidentDashboardData,
} from '@/ported/resident/lib/resident-dashboard';
import {
  downloadResidentInvoicePdf,
  fetchResidentDebts,
  resolveResidentTenantId,
  type ResidentDebtSummary,
} from '@/ported/resident/lib/resident-api';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printContractSummary(
  residentName: string,
  data: ResidentDashboardData,
) {
  const win = window.open('', '_blank', 'noopener,noreferrer,width=760,height=900');
  if (!win) {
    toast.add({
      title: 'Không mở được cửa sổ in',
      description: 'Vui lòng cho phép mở cửa sổ bật lên (pop-up) trên trình duyệt.',
      type: 'error',
    });
    return;
  }
  const rows: Array<[string, string]> = [
    ['Mã hợp đồng', data.contractNumber ?? '—'],
    ['Cư dân đại diện', residentName],
    ['Cơ sở / Phòng', `${data.facilityName ?? '—'} · Phòng ${data.roomCode ?? '—'} (${data.floorName ?? '—'})`],
    ['Ngày bắt đầu', formatDate(data.startsOn)],
    ['Ngày hết hạn', formatDate(data.endsOn)],
    ['Giá thuê hàng tháng', formatMoney(data.rentAmountVnd)],
    ['Tiền cọc phòng', formatMoney(data.requiredDepositVnd)],
    [
      'Thành viên trong phòng',
      data.tenantNames?.length ? data.tenantNames.join(', ') : residentName,
    ],
  ];
  const tableHtml = rows
    .map(
      ([label, val]) =>
        `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(val)}</td></tr>`,
    )
    .join('');

  win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Tóm tắt hợp đồng ${escapeHtml(data.contractNumber ?? '')}</title>
  <style>
    body { font-family: 'Be Vietnam Pro', Arial, sans-serif; color: #26343d; margin: 32px; line-height: 1.5; }
    h1 { font-size: 20px; color: #18364c; margin: 0 0 4px; }
    p.sub { font-size: 13px; color: #55626b; margin: 0 0 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { border: 1px solid #e4e8ea; padding: 10px 12px; text-align: left; }
    th { width: 38%; background: #f6f7f8; color: #55626b; font-weight: 600; }
    .footer { margin-top: 24px; font-size: 12px; color: #55626b; }
  </style>
</head>
<body>
  <h1>Bản tóm tắt hợp đồng thuê phòng</h1>
  <p class="sub">Xuất từ Cổng cư dân HKDN ngày ${escapeHtml(new Date().toLocaleDateString('vi-VN'))}</p>
  <table>${tableHtml}</table>
  <p class="footer">Tài liệu mang tính chất tra cứu thông tin hợp đồng hiện hành của cư dân.</p>
</body>
</html>`);
  win.document.close();
  win.focus();
  win.print();
}

function ResidentDebtCard({ tenantId }: { tenantId: string }) {
  const [debts, setDebts] = useState<ResidentDebtSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const load = async () => {
      if (!tenantId) {
        setLoading(false);
        return;
      }
      try {
        const data = await fetchResidentDebts(tenantId, controller.signal);
        if (mounted && !controller.signal.aborted) {
          setDebts(data);
          setError('');
        }
      } catch (e) {
        if (mounted && !controller.signal.aborted) {
          setError(
            e instanceof Error ? e.message : 'Không tải được công nợ hiện tại.',
          );
        }
      } finally {
        if (mounted && !controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [tenantId]);

  async function handleDownloadPdf(invoiceId: string, invoiceNumber: string) {
    setDownloadingId(invoiceId);
    try {
      await downloadResidentInvoicePdf(
        tenantId,
        invoiceId,
        `hoa-don-${invoiceNumber}.pdf`,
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

  return (
    <section
      className={`space-y-3 rounded-xl border p-4 shadow-xs ${
        debts && debts.summary.overdueCount > 0
          ? 'border-rose-200 bg-rose-50/40'
          : debts && debts.summary.totalOutstandingVnd > 0
            ? 'border-amber-200 bg-amber-50/40'
            : 'border-border bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
              debts && debts.summary.overdueCount > 0
                ? 'bg-rose-100 text-rose-700'
                : debts && debts.summary.totalOutstandingVnd > 0
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            <AlertCircle className="h-4 w-4" />
          </span>
          <h3 className="text-sm font-semibold text-charcoal">
            Công nợ hiện tại
          </h3>
        </div>
        {debts && debts.summary.overdueCount > 0 && (
          <Badge variant="destructive" className="text-[10px]">
            {debts.summary.overdueCount} quá hạn
          </Badge>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : !debts || debts.summary.totalOutstandingVnd <= 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Bạn không có khoản công nợ tồn đọng.</span>
        </div>
      ) : (
        <>
          <div className="flex items-baseline justify-between gap-2 rounded-lg border border-white/80 bg-white/90 px-3 py-2.5">
            <div>
              <p className="text-xs text-muted-foreground">
                Tổng dư nợ ({debts.summary.unpaidCount} hóa đơn)
              </p>
              <p
                className={`mt-0.5 text-xl font-semibold tabular-nums ${
                  debts.summary.overdueCount > 0
                    ? 'text-rose-700'
                    : 'text-amber-800'
                }`}
              >
                {formatMoney(String(debts.summary.totalOutstandingVnd))}
              </p>
            </div>
          </div>

          <div className="divide-y divide-border">
            {debts.items.map((item) => (
              <div
                key={item.invoiceId}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-charcoal">
                    Kỳ {item.periodLabel} · {item.invoiceNumber}
                  </p>
                  <p className="text-muted-foreground tabular-nums">
                    Hạn {formatDate(item.dueOn)}
                    {item.overdueDays > 0
                      ? ` · Quá hạn ${item.overdueDays} ngày`
                      : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold tabular-nums text-charcoal">
                    {formatMoney(String(item.outstandingVnd))}
                  </span>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="outline"
                    aria-label={`Tải PDF hóa đơn ${item.invoiceNumber}`}
                    title="Tải PDF hóa đơn"
                    isDisabled={downloadingId === item.invoiceId}
                    onClick={() =>
                      void handleDownloadPdf(item.invoiceId, item.invoiceNumber)
                    }
                  >
                    {downloadingId === item.invoiceId ? (
                      <Spinner />
                    ) : (
                      <FileDown className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ResidentDashboard() {
  const user = usePortalSession();
  const tenantId = resolveResidentTenantId(user);
  const [residentData, setResidentData] = useState<ResidentDashboardData | null>(
    null,
  );
  const [residentLoading, setResidentLoading] = useState(true);
  const [residentError, setResidentError] = useState('');

  useEffect(() => {
    let mounted = true;
    let controller: AbortController | null = null;
    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      setResidentError('');
      try {
        const data = await fetchResidentDashboard(user, controller.signal);
        if (mounted && !controller.signal.aborted) setResidentData(data);
      } catch (cause) {
        if (mounted && !controller.signal.aborted) {
          setResidentError(
            cause instanceof Error
              ? cause.message
              : 'Không tải được thông tin phòng.',
          );
        }
      } finally {
        if (mounted && !controller.signal.aborted) setResidentLoading(false);
      }
    };
    const refreshOnFocus = () => {
      void load();
    };
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 30_000);
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      mounted = false;
      controller?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [user]);

  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  const todayValue = today.toISOString().slice(0, 10);
  const roomStatus = !residentData?.hasCurrentContract
    ? 'Chưa có phòng'
    : residentData.startsOn && residentData.startsOn > todayValue
      ? 'Sắp thuê'
      : 'Đang thuê';

  return (
    <div className="mx-auto max-w-lg space-y-4 pb-3 lg:grid lg:max-w-none lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-4 lg:col-span-5">
      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-xs">
        {residentLoading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : (
          <>
            <div className="bg-gradient-to-br from-primary to-[#244f6e] p-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25">
                    <Home className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-sky-200">
                      Căn hộ của bạn
                    </p>
                    <h3 className="mt-0.5 text-2xl font-semibold text-white">
                      {residentData?.roomCode ?? 'Chưa được xếp phòng'}
                    </h3>
                  </div>
                </div>
                <span className="rounded-full bg-white/95 px-2.5 py-1 shadow-2xs">
                  <StatusIndicator
                    label={roomStatus}
                    tone={
                      roomStatus === 'Đang thuê'
                        ? 'occupied'
                        : roomStatus === 'Sắp thuê'
                          ? 'reserved'
                          : 'neutral'
                    }
                  />
                </span>
              </div>
              {residentData?.hasCurrentContract && (
                <div className="mt-3 flex items-center gap-1.5 border-t border-white/15 pt-2.5 text-xs text-sky-100">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {residentData.facilityName} · {residentData.floorName}
                </div>
              )}
            </div>
            <div className="p-4">
              {residentData?.hasCurrentContract ? (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-muted-foreground">Sức chứa</span>
                      <p className="mt-0.5 font-semibold tabular-nums text-charcoal">
                        {residentData.occupantCount ?? 1}/
                        {residentData.capacity ?? 1} người
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-muted-foreground">Loại phòng</span>
                      <p className="mt-0.5 font-semibold text-charcoal">
                        {residentData.roomType ?? 'Phòng thuê'}
                      </p>
                    </div>
                    {residentData.areaSqm && (
                      <div className="rounded-lg bg-slate-50 px-3 py-2">
                        <span className="text-muted-foreground">Diện tích</span>
                        <p className="mt-0.5 font-semibold tabular-nums text-charcoal">
                          {residentData.areaSqm} m²
                        </p>
                      </div>
                    )}
                  </div>
                  {!!residentData.tenantNames?.length && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Cư dân trong phòng:{' '}
                      <strong className="font-medium text-charcoal">
                        {residentData.tenantNames.join(', ')}
                      </strong>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs leading-5 text-muted-foreground">
                  {residentError ||
                    'Thông tin phòng sẽ hiển thị sau khi Admin tạo hợp đồng cho bạn.'}
                </p>
              )}
            </div>
          </>
        )}
      </section>

      <section className="rounded-xl border border-border bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <FileText className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-semibold text-charcoal">
              Thông tin hợp đồng thuê
            </h3>
          </div>
          {residentData?.hasCurrentContract && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => printContractSummary(user.displayName, residentData)}
            >
              <Printer className="h-3.5 w-3.5" data-icon="inline-start" />
              In / Lưu PDF
            </Button>
          )}
        </div>
        {residentLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : residentData?.hasCurrentContract ? (
          <>
            <p className="mb-3 border-b border-border pb-3 text-xs text-muted-foreground">
              Mã hợp đồng
              <strong className="ml-1 font-semibold text-charcoal">
                {residentData.contractNumber}
              </strong>
            </p>
            <dl className="divide-y divide-border">
              {[
                ['Ngày bắt đầu', formatDate(residentData.startsOn)],
                ['Ngày hết hạn', formatDate(residentData.endsOn)],
                [
                  'Giá thuê đủ tháng theo hợp đồng',
                  formatMoney(residentData.rentAmountVnd),
                ],
                ['Tiền cọc quy định', formatMoney(residentData.requiredDepositVnd)],
                ...(residentData.depositPaidVnd
                  ? [
                      [
                        'Tiền cọc đã đóng',
                        formatMoney(residentData.depositPaidVnd),
                      ] as [string, string],
                    ]
                  : []),
                ...(residentData.billingCloseDay
                  ? [
                      [
                        'Chu kỳ chốt & hạn đóng',
                        `Chốt ngày ${residentData.billingCloseDay} · Hạn ${residentData.dueDays ?? 5} ngày`,
                      ] as [string, string],
                    ]
                  : []),
                ...(residentData.facilityAddress
                  ? [
                      ['Địa chỉ cơ sở', residentData.facilityAddress] as [
                        string,
                        string,
                      ],
                    ]
                  : []),
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium tabular-nums text-charcoal">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="text-xs leading-5 text-muted-foreground">
            {residentError || 'Chưa có hợp đồng đang thuê hoặc sắp bắt đầu.'}
          </p>
        )}
      </section>

      <ResidentDebtCard tenantId={tenantId} />
      </div>

      <div className="space-y-4 lg:col-span-7">
        <ResidentInvoiceCard user={user} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ResidentUsageCard kind="electricity" />
          <ResidentUsageCard kind="water" />
        </div>
      </div>
    </div>
  );
}

export default function ResidentHomePage() {
  return <ResidentDashboard />;
}
