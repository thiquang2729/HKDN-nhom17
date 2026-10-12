'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Zap,
  Droplet,
  History,
  Layers,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Shield,
  FileText,
} from 'lucide-react';
import {
  energyStore,
  type MeterItem,
  type MeterReadingRecord,
  type MeterSnapshotItem,
} from '@/lib/energy-data';
import { MeterStatusBadge } from '@/components/energy/MeterStatusBadge';
import { TelemetryChart } from '@/components/energy/TelemetryChart';

export default function MeterDetailPage() {
  const params = useParams();
  const router = useRouter();
  const meterIdParam = params.meterId as string;

  const [meter, setMeter] = useState<MeterItem | null>(null);
  const [readings, setReadings] = useState<MeterReadingRecord[]>([]);
  const [snapshots, setSnapshots] = useState<MeterSnapshotItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const found = energyStore.getMeterByCode(meterIdParam);
    if (found) {
      setMeter(found);
      setReadings(energyStore.getReadings(found.id));
      setSnapshots(energyStore.getSnapshots().filter((s) => s.meterCode === found.code || s.meterId === found.id));
    }
    setLoading(false);

    const unsubscribe = energyStore.subscribe(() => {
      const updated = energyStore.getMeterByCode(meterIdParam);
      if (updated) {
        setMeter(updated);
        setReadings(energyStore.getReadings(updated.id));
      }
    });

    return () => unsubscribe();
  }, [meterIdParam]);

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-muted">
        Đang tải thông tin công tơ...
      </div>
    );
  }

  if (!meter) {
    return (
      <div className="p-8 bg-white border border-border rounded-sm text-center">
        <AlertTriangle className="w-8 h-8 text-status-warning mx-auto mb-2" />
        <h2 className="text-sm font-semibold text-charcoal">Không tìm thấy công tơ</h2>
        <p className="text-xs text-muted mt-1 mb-4">
          Mã thiết bị <code>{meterIdParam}</code> không tồn tại hoặc đã bị xóa.
        </p>
        <Link
          href="/energy"
          className="px-3.5 py-1.5 text-xs bg-navy text-white rounded-sm hover:bg-navy-dark inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại danh sách</span>
        </Link>
      </div>
    );
  }

  const isOverload = meter.status === 'overload';

  return (
    <div className="space-y-5">
      {/* Back button & Breadcrumbs */}
      <div>
        <div className="text-xs text-muted mb-1 flex items-center gap-1.5">
          <Link href="/energy" className="hover:text-navy transition-colors">
            Năng lượng
          </Link>
          <span>/</span>
          <span className="text-charcoal font-medium">Chi tiết {meter.code}</span>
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
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-charcoal tracking-tight">
                  Công tơ {meter.code}
                </h1>
                <MeterStatusBadge status={meter.status} />
              </div>
              <p className="text-xs text-muted mt-0.5">
                Gán tại phòng {meter.roomCode} ({meter.floor}) · Cư dân đại diện: {meter.residentName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/energy/readings?meterId=${meter.id}`}
              className="px-3 py-1.5 text-xs border border-border bg-white text-charcoal hover:bg-paper rounded-sm transition-colors flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5 text-muted" />
              <span>Ghi chỉ số tay</span>
            </Link>
            <Link
              href="/energy/snapshots"
              className="px-3 py-1.5 text-xs bg-navy text-white hover:bg-navy-dark rounded-sm transition-colors flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Xem Snapshots</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Grid: Overview Information & Technical Specs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Metric 1 */}
        <div className="p-4 bg-white border border-border rounded-sm">
          <span className="text-xs text-muted block mb-1">Công suất tức thời</span>
          <div
            className={`text-2xl font-semibold tabular-nums ${
              isOverload ? 'text-status-danger' : 'text-charcoal'
            }`}
          >
            {meter.currentPowerW.toLocaleString('vi-VN')} W
          </div>
          <div className="text-[11px] text-muted mt-1.5 flex items-center justify-between">
            <span>Ngưỡng cảnh báo:</span>
            <span className="font-medium text-charcoal">{meter.thresholdPowerW.toLocaleString('vi-VN')} W</span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="p-4 bg-white border border-border rounded-sm">
          <span className="text-xs text-muted block mb-1">Chỉ số tích lũy gần nhất</span>
          <div className="text-2xl font-semibold text-charcoal tabular-nums">
            {meter.lastReadingValue.toLocaleString('vi-VN')} {meter.lastReadingUnit}
          </div>
          <div className="text-[11px] text-muted mt-1.5 flex items-center justify-between">
            <span>Thời điểm nhận tin:</span>
            <span className="font-medium text-charcoal">{meter.lastSeenAt}</span>
          </div>
        </div>

        {/* Metric 3: Technical Specs */}
        <div className="p-4 bg-white border border-border rounded-sm space-y-1.5 text-xs">
          <span className="text-muted font-medium block mb-1">Thông số kỹ thuật</span>
          <div className="flex justify-between">
            <span className="text-muted">Serial Number:</span>
            <span className="font-mono text-charcoal">{meter.serialNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Giao thức IoT:</span>
            <span className="text-charcoal">{meter.providerCode}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Device ID:</span>
            <span className="font-mono text-charcoal">{meter.providerDeviceId}</span>
          </div>
        </div>
      </div>

      {/* Telemetry Chart Section */}
      {meter.utilityType === 'electricity' && (
        <div className="p-4 bg-white border border-border rounded-sm">
          <h2 className="text-xs font-semibold text-charcoal mb-3 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-status-warning" />
            Đặc tuyến phụ tải 24 giờ qua (Realtime Telemetry)
          </h2>
          <TelemetryChart
            currentPowerW={meter.currentPowerW}
            thresholdW={meter.thresholdPowerW}
            isOverload={isOverload}
          />
        </div>
      )}

      {/* Readings Table History */}
      <div className="bg-white border border-border rounded-sm overflow-hidden">
        <div className="p-3 border-b border-border flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-muted" />
            <h2 className="text-xs font-semibold text-charcoal">
              Lịch sử các lần chốt và ghi nhận chỉ số
            </h2>
          </div>
          <Link
            href={`/energy/readings?meterId=${meter.id}`}
            className="text-xs text-navy font-medium hover:underline flex items-center gap-1"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>+ Ghi nhận chỉ số mới</span>
          </Link>
        </div>

        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-paper border-b border-border text-muted font-medium uppercase text-[11px]">
              <th className="py-2.5 px-4 font-medium">Thời điểm đọc</th>
              <th className="py-2.5 px-4 font-medium text-right">Chỉ số ({meter.lastReadingUnit})</th>
              <th className="py-2.5 px-4 font-medium">Nguồn dữ liệu</th>
              <th className="py-2.5 px-4 font-medium">Người ghi nhận</th>
              <th className="py-2.5 px-4 font-medium">Ghi chú</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-charcoal">
            {readings.length > 0 ? (
              readings.map((r) => (
                <tr key={r.id} className="hover:bg-paper/40 transition-colors">
                  <td className="py-3 px-4 font-medium">{r.readAt}</td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums">
                    {r.value.toLocaleString('vi-VN')} {r.unit}
                  </td>
                  <td className="py-3 px-4 text-muted">
                    {r.source === 'iot_gateway' ? 'Đọc tự động (IoT)' : 'Nhập tay (Manual)'}
                  </td>
                  <td className="py-3 px-4 text-muted">
                    {r.recordedBy || 'Hệ thống'}
                  </td>
                  <td className="py-3 px-4 text-muted">
                    {r.note || '--'}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-6 text-center text-muted">
                  Chưa có lịch sử đọc chỉ số nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Snapshots Table */}
      {snapshots.length > 0 && (
        <div className="bg-white border border-border rounded-sm overflow-hidden">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-muted" />
              <h2 className="text-xs font-semibold text-charcoal">
                Các bản đóng băng kỳ tính tiền (Immutable Snapshots)
              </h2>
            </div>
            <span className="text-[11px] text-muted">Dùng làm căn cứ tính hóa đơn</span>
          </div>

          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-paper border-b border-border text-muted font-medium uppercase text-[11px]">
                <th className="py-2.5 px-4 font-medium">Kỳ hóa đơn / Hợp đồng</th>
                <th className="py-2.5 px-4 font-medium">Loại snapshot</th>
                <th className="py-2.5 px-4 font-medium text-right">Chỉ số chốt</th>
                <th className="py-2.5 px-4 font-medium">Thời điểm đóng băng</th>
                <th className="py-2.5 px-4 font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-charcoal">
              {snapshots.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4 font-medium text-navy">
                    {s.billingPeriodName}
                  </td>
                  <td className="py-3 px-4 text-muted">
                    {s.type === 'period_close' ? 'Chốt kỳ định kỳ' : 'Chốt trả phòng (Move-out)'}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums">
                    {s.frozenValue.toLocaleString('vi-VN')} {s.unit}
                  </td>
                  <td className="py-3 px-4 text-muted">{s.frozenAt}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1.5 text-status-success text-xs font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
                      Bất biến (Đã khóa)
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
