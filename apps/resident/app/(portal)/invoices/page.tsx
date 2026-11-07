'use client';

import { useEffect, useState } from 'react';
import { Receipt, RefreshCw } from 'lucide-react';
import { usePortalSession } from '@/components/auth/PortalSessionGate';
import { dateLabel, fetchResidentDashboard, money, type ResidentDashboard } from '@/lib/resident-dashboard';

const invoiceStatus: Record<string, string> = { issued: 'Chờ thanh toán', partially_paid: 'Thanh toán một phần', overdue: 'Quá hạn' };

export default function ResidentInvoicesPage() {
  const user = usePortalSession();
  const [data, setData] = useState<ResidentDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void fetchResidentDashboard(user, controller.signal).then(setData).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được hóa đơn.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh, user]);

  if (loading) return <p role="status" className="border border-border bg-white p-5 text-sm text-muted">Đang tải hóa đơn…</p>;
  if (error) return <div role="alert" className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button type="button" onClick={() => setRefresh(value => value + 1)} className="mt-2 flex items-center gap-1 font-medium underline"><RefreshCw className="h-3.5 w-3.5"/>Thử lại</button></div>;
  if (!data?.hasCurrentContract || !data.invoiceNumber) return <section className="border border-border bg-white p-5 text-center"><Receipt className="mx-auto h-6 w-6 text-muted"/><h2 className="mt-2 text-sm font-semibold text-charcoal">Chưa có hóa đơn cần thanh toán</h2><p className="mt-1 text-xs leading-5 text-muted">Hóa đơn sẽ xuất hiện tại đây sau khi ban quản lý phát hành.</p></section>;

  return <div className="space-y-4">
    <section className="border border-border bg-white p-4">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted"><span>{data.invoiceNumber}</span><span className={`font-medium ${data.invoiceStatus === 'overdue' ? 'text-rose-700' : 'text-amber-700'}`}>{invoiceStatus[data.invoiceStatus || ''] || 'Chưa thanh toán'}</span></div>
      <div className="text-2xl font-semibold text-charcoal">{money(data.invoiceOutstandingVnd)}</div>
      <div className="mt-1 text-xs text-muted">Còn phải thanh toán · Hạn {dateLabel(data.invoiceDueOn)}</div>
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-muted">
        {(data.invoiceLines || []).map((line, index) => <div key={`${line.description}-${index}`} className="flex justify-between gap-3"><span>{line.description}</span><span className="shrink-0 font-medium text-charcoal">{money(line.amountVnd)}</span></div>)}
        <div className="flex justify-between border-t border-border pt-2"><span>Tổng hóa đơn</span><span className="font-medium text-charcoal">{money(data.invoiceTotalVnd)}</span></div>
        <div className="flex justify-between"><span>Đã thanh toán</span><span className="font-medium text-charcoal">{money(data.invoicePaidVnd)}</span></div>
      </div>
      <div className="mt-4 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Thanh toán trực tuyến/VietQR chưa được cấu hình cho hóa đơn này. Vui lòng liên hệ ban quản lý để nhận hướng dẫn thanh toán.</div>
    </section>
  </div>;
}
