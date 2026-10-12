'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Layers,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Clock,
  RefreshCw,
  Search,
  Filter,
  Play,
} from 'lucide-react';
import { energyStore, type MeterSnapshotItem } from '@/lib/energy-data';

export default function MeterSnapshotsPage() {
  const [snapshots, setSnapshots] = useState<MeterSnapshotItem[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'period_close' | 'move_out'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isFreezing, setIsFreezing] = useState(false);
  const [jobFeedback, setJobFeedback] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setSnapshots(energyStore.getSnapshots());
    update();
    const unsubscribe = energyStore.subscribe(update);
    return () => unsubscribe();
  }, []);

  const filteredSnapshots = useMemo(() => {
    return snapshots.filter((s) => {
      if (filterType !== 'all' && s.type !== filterType) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchRoom = s.roomCode.toLowerCase().includes(query);
        const matchMeter = s.meterCode.toLowerCase().includes(query);
        const matchPeriod = s.billingPeriodName.toLowerCase().includes(query);
        if (!matchRoom && !matchMeter && !matchPeriod) return false;
      }
      return true;
    });
  }, [snapshots, filterType, searchQuery]);

  const handleTriggerPeriodFreeze = () => {
    setIsFreezing(true);
    setJobFeedback('Đang gửi lệnh yêu cầu chốt kỳ (POST /billing-periods/bp-2026-10/meter-freezes -> 202 Accepted)...');

    setTimeout(() => {
      const res = energyStore.triggerPeriodFreeze('Kỳ 10/2026 (Chốt sớm)');
      setIsFreezing(false);
      setJobFeedback(`Hoàn tất chốt snapshot thành công cho ${res.count} công tơ. Bản ghi đã được đóng băng bất biến.`);
      setTimeout(() => setJobFeedback(null), 5000);
    }, 1200);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <div className="text-xs text-muted mb-1 flex items-center gap-1.5">
          <Link href="/energy" className="hover:text-navy transition-colors">
            Năng lượng
          </Link>
          <span>/</span>
          <span className="text-charcoal font-medium">Lịch sử Snapshot</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/energy"
              className="p-1.5 rounded-sm border border-border hover:bg-paper transition-colors text-charcoal"
              title="Quay lại danh sách"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-charcoal tracking-tight">
                Bản ghi Đóng băng Chỉ số (Meter Snapshots)
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Bản ghi bất biến tại thời điểm chốt kỳ hoặc trả phòng, làm căn cứ pháp lý lập hóa đơn
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTriggerPeriodFreeze}
              disabled={isFreezing}
              className="px-3.5 py-1.5 text-xs font-medium bg-navy text-white hover:bg-navy-dark rounded-sm transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isFreezing ? 'Đang thực thi chốt...' : 'Kích hoạt chốt kỳ (Freeze Period)'}</span>
            </button>
          </div>
        </div>
      </div>

      {jobFeedback && (
        <div className="p-3 bg-navy/5 border border-navy/20 rounded-sm text-xs text-navy flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
          <span>{jobFeedback}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-white border border-border rounded-sm">
        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              filterType === 'all'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Tất cả ({snapshots.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('period_close')}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              filterType === 'period_close'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Chốt kỳ định kỳ ({snapshots.filter((s) => s.type === 'period_close').length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('move_out')}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              filterType === 'move_out'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Chốt trả phòng ({snapshots.filter((s) => s.type === 'move_out').length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo phòng, kỳ hóa đơn..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-border rounded-sm text-charcoal placeholder-muted focus:outline-none focus:border-navy"
          />
        </div>
      </div>

      {/* Snapshots Table */}
      <div className="bg-white border border-border rounded-sm overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-paper border-b border-border text-muted font-medium uppercase text-[11px]">
              <th className="py-2.5 px-4 font-medium">Kỳ / Sự kiện chốt</th>
              <th className="py-2.5 px-4 font-medium">Loại snapshot</th>
              <th className="py-2.5 px-4 font-medium">Phòng &amp; Công tơ</th>
              <th className="py-2.5 px-4 font-medium text-right">Chỉ số đóng băng</th>
              <th className="py-2.5 px-4 font-medium">Thời điểm khóa</th>
              <th className="py-2.5 px-4 font-medium">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-charcoal">
            {filteredSnapshots.length > 0 ? (
              filteredSnapshots.map((s) => (
                <tr key={s.id} className="hover:bg-paper/40 transition-colors">
                  <td className="py-3 px-4 font-medium text-navy">
                    {s.billingPeriodName}
                  </td>
                  <td className="py-3 px-4 text-muted">
                    {s.type === 'period_close' ? 'Chốt định kỳ 23:59' : 'Quyết toán trả phòng'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-charcoal">{s.roomCode}</span>{' '}
                    <span className="text-muted text-[11px]">({s.meterCode})</span>
                  </td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums text-charcoal">
                    {s.frozenValue.toLocaleString('vi-VN')} {s.unit}
                  </td>
                  <td className="py-3 px-4 text-muted">{s.frozenAt}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1.5 text-status-success text-xs font-medium">
                      <Lock className="w-3 h-3 text-status-success" />
                      <span>Bất biến (Immutable)</span>
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Không tìm thấy bản ghi snapshot nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
