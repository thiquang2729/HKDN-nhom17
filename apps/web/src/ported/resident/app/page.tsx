'use client';

import { useEffect, useState } from 'react';
import { FileText, Home, MapPin } from 'lucide-react';
import { PortalSessionGate, usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { ResidentPortalShell } from '@/ported/resident/components/portal/ResidentPortalShell';
import { ResidentLiveProvider, ResidentUsageCard } from '@/ported/resident/components/portal/resident-live-data';
import { ResidentInvoiceCard } from '@/ported/resident/components/portal/resident-invoice-card';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchResidentDashboard, money as formatMoney, dateLabel as formatDate, type ResidentDashboard as ResidentDashboardData } from '@/ported/resident/lib/resident-dashboard';

function ResidentDashboard() {
  const user = usePortalSession();
  const [residentData, setResidentData] = useState<ResidentDashboardData | null>(null);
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
        if (mounted && !controller.signal.aborted) setResidentError(cause instanceof Error ? cause.message : 'Không tải được thông tin phòng.');
      } finally {
        if (mounted && !controller.signal.aborted) setResidentLoading(false);
      }
    };
    const refreshOnFocus = () => { void load(); };
    void load();
    const timer = window.setInterval(() => { void load(); }, 30_000);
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
  const roomStatus = !residentData?.hasCurrentContract ? 'Chưa có phòng'
    : residentData.startsOn && residentData.startsOn > todayValue ? 'Sắp thuê' : 'Đang thuê';

  return <div className="mx-auto max-w-lg space-y-4 pb-3">
    <section className="rounded-sm border border-border bg-white p-4 shadow-sm">
      {residentLoading ? <div className="space-y-3"><Skeleton className="h-5 w-2/3"/><Skeleton className="h-8 w-1/3"/><Skeleton className="h-4 w-full"/></div> : <>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-blue-50 text-navy"><Home className="h-5 w-5"/></span>
            <div><p className="text-[11px] font-medium uppercase tracking-wide text-muted">Căn hộ của bạn</p><h3 className="mt-0.5 text-2xl font-semibold text-navy">{residentData?.roomCode ?? 'Chưa được xếp phòng'}</h3></div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${roomStatus === 'Đang thuê' ? 'bg-emerald-50 text-emerald-700' : roomStatus === 'Sắp thuê' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${roomStatus === 'Đang thuê' ? 'bg-emerald-500' : roomStatus === 'Sắp thuê' ? 'bg-blue-500' : 'bg-slate-400'}`} />
            {roomStatus}
          </span>
        </div>
        {residentData?.hasCurrentContract ? <>
          <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-xs text-muted"><MapPin className="h-3.5 w-3.5 shrink-0"/>{residentData.facilityName} · {residentData.floorName}</div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs"><div><span className="text-muted">Sức chứa</span><p className="mt-1 font-medium text-charcoal">{residentData.occupantCount ?? 1}/{residentData.capacity ?? 1} người</p></div><div><span className="text-muted">Loại phòng</span><p className="mt-1 font-medium text-charcoal">{residentData.roomType ?? 'Phòng thuê'}</p></div>{residentData.areaSqm && <div><span className="text-muted">Diện tích</span><p className="mt-1 font-medium text-charcoal">{residentData.areaSqm} m²</p></div>}</div>
          {!!residentData.tenantNames?.length && <p className="mt-2 text-xs text-muted">Cư dân trong phòng: {residentData.tenantNames.join(', ')}</p>}
        </> : <p className="mt-3 border-t border-border pt-3 text-xs leading-5 text-muted">{residentError || 'Thông tin phòng sẽ hiển thị sau khi Admin tạo hợp đồng cho bạn.'}</p>}
      </>}
    </section>

    <section className="rounded-sm border border-border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-navy"/><h3 className="text-sm font-semibold text-charcoal">Thông tin hợp đồng thuê</h3></div>
      {residentLoading ? <div className="space-y-3"><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-4/5"/><Skeleton className="h-4 w-2/3"/></div>
        : residentData?.hasCurrentContract ? <>
          <p className="mb-3 border-b border-border pb-3 text-xs text-muted">Mã hợp đồng <strong className="ml-1 font-semibold text-charcoal">{residentData.contractNumber}</strong></p>
          <dl className="divide-y divide-border">{[
            ['Ngày bắt đầu', formatDate(residentData.startsOn)], ['Ngày hết hạn', formatDate(residentData.endsOn)],
            ['Giá thuê đủ tháng theo hợp đồng', formatMoney(residentData.rentAmountVnd)],
            ['Tiền cọc phòng', formatMoney(residentData.requiredDepositVnd)],
          ].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 py-2.5 text-xs"><dt className="text-muted">{label}</dt><dd className="text-right font-medium text-charcoal">{value}</dd></div>)}</dl>
        </> : <p className="text-xs leading-5 text-muted">{residentError || 'Chưa có hợp đồng đang thuê hoặc sắp bắt đầu.'}</p>}
    </section>

    <ResidentInvoiceCard user={user}/>
    <ResidentUsageCard kind="electricity"/>
    <ResidentUsageCard kind="water"/>
  </div>;
}

export default function ResidentHomePage() {
  return <PortalSessionGate><ResidentLiveProvider><ResidentPortalShell><ResidentDashboard /></ResidentPortalShell></ResidentLiveProvider></PortalSessionGate>;
}
