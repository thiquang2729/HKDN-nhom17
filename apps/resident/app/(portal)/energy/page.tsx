'use client';

import { useEffect, useState } from 'react';
import { Building2, RefreshCw, Zap } from 'lucide-react';
import { usePortalSession } from '@/components/auth/PortalSessionGate';
import { fetchResidentDashboard, type ResidentDashboard } from '@/lib/resident-dashboard';

export default function ResidentEnergyPage() {
  const user = usePortalSession();
  const [data, setData] = useState<ResidentDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void fetchResidentDashboard(user, controller.signal).then(setData).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được thông tin phòng.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh, user]);

  if (loading) return <p role="status" className="border border-border bg-white p-5 text-sm text-muted">Đang tải thông tin công tơ…</p>;
  if (error) return <div role="alert" className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button type="button" onClick={() => setRefresh(value => value + 1)} className="mt-2 flex items-center gap-1 font-medium underline"><RefreshCw className="h-3.5 w-3.5"/>Thử lại</button></div>;
  return <div className="space-y-4">
    {data?.hasCurrentContract ? <section className="border border-border bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">Phòng của bạn</p>
      <div className="mt-2 flex items-center gap-2"><Building2 className="h-4 w-4 text-navy"/><span className="text-sm font-semibold text-charcoal">{data.roomCode} · {data.facilityName}</span></div>
      <p className="mt-1 text-xs text-muted">{data.floorName}</p>
    </section> : <section className="border border-amber-200 bg-amber-50 p-4 text-sm text-charcoal"><div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-amber-700"/><span className="font-medium">Chưa có phòng đang thuê được liên kết.</span></div></section>}
    <section className="border border-border bg-white p-5 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50"><Zap className="h-6 w-6 text-amber-600"/></span>
      <h2 className="mt-3 text-base font-semibold text-charcoal">Chưa có số liệu công tơ</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-5 text-muted">Khi ban quản lý liên kết công tơ với phòng và thiết bị gửi dữ liệu, chỉ số điện cùng lịch sử tiêu thụ sẽ hiển thị tại đây.</p>
    </section>
  </div>;
}
