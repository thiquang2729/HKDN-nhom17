'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Building2, CalendarDays, FileText, Receipt, RefreshCw, Zap } from 'lucide-react';
import { PortalSessionGate, usePortalSession } from '@/components/auth/PortalSessionGate';
import { ResidentPortalShell } from '@/components/portal/ResidentPortalShell';
import { dateLabel, fetchResidentDashboard, money, type ResidentDashboard } from '@/lib/resident-dashboard';

function ResidentDashboard() {
  const user = usePortalSession();
  const [data, setData] = useState<ResidentDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true); setError('');
    try { setData(await fetchResidentDashboard(user, signal)); }
    catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được thông tin cư dân.');
    } finally { if (!signal.aborted) setLoading(false); }
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reload]);

  return <div className="mx-auto max-w-lg space-y-4 pb-2">
    <section className="rounded-sm bg-navy p-5 text-white shadow-sm">
      <p className="text-xs uppercase tracking-wide text-white/70">Cổng cư dân HKDN</p>
      <h1 className="mt-1 text-xl font-semibold">Xin chào, {user.displayName}</h1>
      <p className="mt-1 text-sm text-white/80">Thông tin phòng ở, hợp đồng và thanh toán của bạn.</p>
    </section>

    {error && <section role="alert" className="flex items-start gap-2 border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0"/><div className="flex-1">{error}<button type="button" onClick={() => setReload(value => value + 1)} className="mt-2 inline-flex items-center gap-1 font-medium underline"><RefreshCw className="h-3.5 w-3.5"/>Tải lại</button></div></section>}
    {loading && <section role="status" className="border border-border bg-white p-5 text-sm text-muted">Đang tải thông tin phòng và hợp đồng…</section>}

    {!loading && data && <>
      {data.hasCurrentContract ? <>
        <section className="border border-border bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-xs font-medium uppercase tracking-wide text-muted">Phòng đang ở</p><h2 className="mt-1 text-3xl font-semibold text-navy">{data.roomCode}</h2><p className="mt-1 text-sm text-charcoal">{data.facilityName} · {data.floorName}</p></div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500"/>Đang thuê</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm"><div><p className="text-xs text-muted">Tiền thuê mỗi tháng</p><p className="mt-1 font-semibold text-charcoal">{money(data.rentAmountVnd)}</p></div><div><p className="text-xs text-muted">Mã hợp đồng</p><p className="mt-1 font-semibold text-charcoal">{data.contractNumber}</p></div></div>
        </section>

        <section className="border border-border bg-white p-4">
          <div className="mb-3 flex items-center gap-2"><CalendarDays className="h-4 w-4 text-navy"/><h2 className="text-sm font-semibold text-charcoal">Thời hạn hợp đồng</h2></div>
          <div className="flex items-center justify-between gap-2 text-sm"><span className="text-muted">Ngày bắt đầu</span><span className="font-medium text-charcoal">{dateLabel(data.startsOn)}</span></div>
          <div className="mt-2 flex items-center justify-between gap-2 text-sm"><span className="text-muted">Ngày kết thúc</span><span className="font-medium text-charcoal">{dateLabel(data.endsOn)}</span></div>
          <Link href="/contracts" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-navy">Xem hợp đồng <ArrowRight className="h-3.5 w-3.5"/></Link>
        </section>

        <section className="border border-border bg-white p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-wide text-muted">Hóa đơn cần thanh toán</p>{data.invoiceOutstandingVnd ? <><p className="mt-1 text-2xl font-semibold text-charcoal">{money(data.invoiceOutstandingVnd)}</p><p className="mt-1 text-xs text-muted">{data.invoiceNumber} · Hạn {dateLabel(data.invoiceDueOn)}</p></> : <><p className="mt-1 text-base font-semibold text-emerald-700">Không có khoản cần thanh toán</p><p className="mt-1 text-xs text-muted">Hóa đơn sẽ xuất hiện tại đây khi được phát hành.</p></>}</div><Receipt className="h-5 w-5 text-navy"/></div>
          <Link href="/invoices" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-navy">Xem hóa đơn <ArrowRight className="h-3.5 w-3.5"/></Link>
        </section>
      </> : <section className="border border-amber-200 bg-amber-50 p-5">
        <div className="flex items-start gap-3"><Building2 className="mt-0.5 h-5 w-5 text-amber-700"/><div><h2 className="text-sm font-semibold text-charcoal">Chưa có hợp đồng đang ở</h2><p className="mt-1 text-sm leading-5 text-charcoal">Tài khoản đã được tạo nhưng chưa có hợp đồng thuê đang hiệu lực trong tổ chức này. Vui lòng liên hệ ban quản lý để được hỗ trợ.</p></div></div>
      </section>}

      <section aria-label="Tiện ích" className="grid grid-cols-3 gap-2">
        <Link href="/invoices" className="flex flex-col items-center gap-2 border border-border bg-white p-3 text-center text-xs font-medium text-charcoal hover:border-navy"><Receipt className="h-5 w-5 text-navy"/>Hóa đơn</Link>
        <Link href="/energy" className="flex flex-col items-center gap-2 border border-border bg-white p-3 text-center text-xs font-medium text-charcoal hover:border-navy"><Zap className="h-5 w-5 text-navy"/>Năng lượng</Link>
        <Link href="/contracts" className="flex flex-col items-center gap-2 border border-border bg-white p-3 text-center text-xs font-medium text-charcoal hover:border-navy"><FileText className="h-5 w-5 text-navy"/>Hợp đồng</Link>
      </section>
    </>}
  </div>;
}

export default function ResidentHomePage() {
  return <ResidentHome />;
}

function ResidentHome() {
  return <PortalSessionGate><ResidentPortalShell><ResidentDashboard /></ResidentPortalShell></PortalSessionGate>;
}
