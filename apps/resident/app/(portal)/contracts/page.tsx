'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Building2, CalendarDays, RefreshCw } from 'lucide-react';
import { usePortalSession } from '@/components/auth/PortalSessionGate';
import { dateLabel, fetchResidentDashboard, money, type ResidentDashboard } from '@/lib/resident-dashboard';

export default function ResidentContractsPage() {
  const user = usePortalSession();
  const [data, setData] = useState<ResidentDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void fetchResidentDashboard(user, controller.signal).then(setData).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được hợp đồng.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh, user]);

  if (loading) return <p role="status" className="border border-border bg-white p-5 text-sm text-muted">Đang tải hợp đồng…</p>;
  if (error) return <div role="alert" className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button type="button" onClick={() => setRefresh(value => value + 1)} className="mt-2 flex items-center gap-1 font-medium underline"><RefreshCw className="h-3.5 w-3.5"/>Thử lại</button></div>;
  if (!data?.hasCurrentContract) return <section className="border border-amber-200 bg-amber-50 p-4 text-sm text-charcoal"><div className="flex gap-2"><Building2 className="h-4 w-4 shrink-0 text-amber-700"/><div><h2 className="font-semibold">Chưa có hợp đồng đang hiệu lực</h2><p className="mt-1">Liên hệ ban quản lý nếu bạn cho rằng thông tin này chưa chính xác.</p></div></div></section>;

  return <div className="space-y-4">
    <section className="border border-border bg-white p-4">
      <div className="flex items-center justify-between gap-2 text-xs text-muted"><span>Hợp đồng thuê · {data.contractNumber}</span><span className="font-medium text-emerald-700">Đang hiệu lực</span></div>
      <div className="mt-2 text-base font-semibold text-charcoal">Phòng {data.roomCode} — {data.facilityName}</div>
      <div className="mt-1 text-xs text-muted">{data.floorName}</div>
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-1.5 text-muted"><CalendarDays className="h-3.5 w-3.5"/>Ngày bắt đầu</span><span className="font-medium text-charcoal">{dateLabel(data.startsOn)}</span></div>
        <div className="flex items-center justify-between gap-3"><span className="text-muted">Ngày kết thúc</span><span className="font-medium text-charcoal">{dateLabel(data.endsOn)}</span></div>
      </div>
      <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between gap-3"><span className="text-muted">Tiền thuê hàng tháng</span><span className="font-medium text-charcoal">{money(data.rentAmountVnd)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted">Tiền cọc theo hợp đồng</span><span className="font-medium text-charcoal">{money(data.requiredDepositVnd)}</span></div>
      </div>
    </section>
    <p className="text-xs leading-5 text-muted">Thông tin được lấy từ hợp đồng đang liên kết với tài khoản cư dân của bạn. Nếu có sai sót, vui lòng liên hệ ban quản lý.</p>
  </div>;
}
