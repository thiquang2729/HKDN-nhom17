'use client';

import React from 'react';
import Link from 'next/link';
import { X, CheckCircle2, Edit3, ArrowRight, History, Layers } from 'lucide-react';
import type { MeterItem, MeterReadingRecord } from '@/lib/energy-data';
import { TelemetryChart } from './TelemetryChart';
import { MeterStatusBadge } from './MeterStatusBadge';

interface SideDrawerProps {
  meter: MeterItem | null;
  readings: MeterReadingRecord[];
  onClose: () => void;
  onAcknowledgeAlert?: (meter: MeterItem) => void;
}

export function SideDrawer({
  meter,
  readings,
  onClose,
  onAcknowledgeAlert,
}: SideDrawerProps) {
  if (!meter) return null;

  const isOverload = meter.status === 'overload';

  return (
    <div className="w-full lg:w-[32%] bg-white border border-border rounded-sm shadow-sm flex flex-col p-4 shrink-0 transition-all">
      {/* Drawer Header */}
      <div className="flex items-start justify-between pb-3 border-b border-border">
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-1.5 text-xs text-muted mb-0.5">
            <span className="font-mono font-medium text-charcoal">{meter.code}</span>
            <span>•</span>
            <span>{meter.utilityType === 'electricity' ? 'Điện năng (kWh)' : 'Nước sinh hoạt (m³)'}</span>
          </div>
          <h2 className="text-base font-semibold text-charcoal truncate">
            Chi tiết {meter.code}
          </h2>
          <div className="text-xs text-muted mt-0.5">
            Phòng {meter.roomCode} ({meter.floor}) · Cư dân: {meter.residentName}
          </div>

          <div className="mt-2">
            <MeterStatusBadge
              status={meter.status}
              label={
                isOverload
                  ? `Cảnh báo quá tải (${meter.currentPowerW.toLocaleString('vi-VN')} W)`
                  : undefined
              }
            />
          </div>
        </div>

        <button
          onClick={onClose}
          type="button"
          title="Đóng panel"
          className="p-1 rounded-sm text-muted hover:text-charcoal hover:bg-paper transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col gap-4 pt-4">
        {/* Realtime Parameter Cards */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 rounded-sm bg-white border border-border">
            <span className="text-[11px] text-muted block">Công suất tức thời</span>
            <div
              className={`text-lg font-semibold mt-1 tabular-nums ${
                isOverload ? 'text-status-danger' : 'text-charcoal'
              }`}
            >
              {meter.currentPowerW.toLocaleString('vi-VN')} W
            </div>
            <span
              className={`text-[10px] block mt-0.5 ${
                isOverload ? 'text-status-danger/80' : 'text-muted'
              }`}
            >
              {isOverload
                ? `Vượt ngưỡng ${meter.thresholdPowerW.toLocaleString('vi-VN')} W`
                : 'Định mức an toàn'}
            </span>
          </div>

          <div className="p-3 rounded-sm bg-white border border-border">
            <span className="text-[11px] text-muted block">Chỉ số tích lũy</span>
            <div className="text-lg font-semibold text-charcoal mt-1 tabular-nums">
              {meter.lastReadingValue.toLocaleString('vi-VN', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{' '}
              {meter.lastReadingUnit}
            </div>
            <span className="text-[10px] text-muted block mt-0.5">
              Cập nhật: {meter.lastSeenAt}
            </span>
          </div>
        </div>

        {/* Telemetry Chart */}
        {meter.utilityType === 'electricity' && (
          <TelemetryChart
            currentPowerW={meter.currentPowerW}
            thresholdW={meter.thresholdPowerW}
            isOverload={isOverload}
          />
        )}

        {/* 3 Latest Readings */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between text-xs text-muted font-medium mb-1.5">
            <span className="flex items-center gap-1">
              <History className="w-3.5 h-3.5" />
              Lịch sử chốt chỉ số gần nhất
            </span>
            <Link
              href={`/energy/${meter.id}`}
              className="text-[11px] text-navy hover:underline"
            >
              Xem tất cả
            </Link>
          </div>

          <div className="bg-white border border-border rounded-sm divide-y divide-border">
            {readings.length > 0 ? (
              readings.slice(0, 3).map((rd) => (
                <div key={rd.id} className="p-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-charcoal">{rd.readAt}</div>
                    <div className="text-[10px] text-muted">
                      {rd.source === 'iot_gateway' ? 'Đọc tự động qua IoT' : 'Nhân viên nhập tay'}
                    </div>
                  </div>
                  <div className="font-semibold text-charcoal tabular-nums">
                    {rd.value.toLocaleString('vi-VN')} {rd.unit}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-3 text-center text-xs text-muted">
                Chưa có dữ liệu chốt chỉ số
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons Footer */}
        <div className="flex flex-col gap-2 pt-1 border-t border-border">
          {isOverload && onAcknowledgeAlert && (
            <button
              type="button"
              onClick={() => onAcknowledgeAlert(meter)}
              className="w-full h-8 px-3 rounded-sm bg-navy text-white hover:bg-navy-dark transition-colors text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Xác nhận xử lý cảnh báo quá tải</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/energy/readings?meterId=${meter.id}`}
              className="h-8 px-3 rounded-sm border border-border bg-white text-charcoal hover:bg-paper transition-colors text-xs font-medium flex items-center justify-center gap-1.5 text-center"
            >
              <Edit3 className="w-3.5 h-3.5 text-muted" />
              <span>Ghi số tay</span>
            </Link>

            <Link
              href={`/energy/${meter.id}`}
              className="h-8 px-3 rounded-sm border border-border bg-white text-charcoal hover:bg-paper transition-colors text-xs font-medium flex items-center justify-center gap-1.5 text-center"
            >
              <span>Xem chi tiết</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
