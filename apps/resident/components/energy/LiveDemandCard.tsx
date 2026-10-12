import React from 'react';
import { Zap, CheckCircle2, AlertTriangle } from 'lucide-react';

interface LiveDemandCardProps {
  powerW: number;
  todayKwh: number;
  todayCostVnd: number;
  isOnline: boolean;
}

export function LiveDemandCard({
  powerW,
  todayKwh,
  todayCostVnd,
  isOnline,
}: LiveDemandCardProps) {
  const isOverload = powerW > 3500;

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-border flex flex-col gap-2">
      {/* Card Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-muted text-xs uppercase tracking-wider font-medium">
          <Zap className="w-4 h-4 text-navy shrink-0" />
          <span>Công suất hiện tại</span>
        </div>
        {isOnline ? (
          <div className="flex items-center gap-1.5 text-[11px] text-status-success font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
            <span>• Trực tiếp</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] text-status-warning font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-status-warning" />
            <span>• Mất kết nối</span>
          </div>
        )}
      </div>

      {/* Hero Live Wattage */}
      <div className="flex items-baseline gap-2 pt-1">
        <span className="text-[40px] leading-none font-bold text-navy tracking-tight tabular-nums">
          {isOnline ? powerW.toLocaleString('vi-VN') : '--'}
        </span>
        <span className="text-base text-navy font-semibold">W</span>
      </div>

      {/* Descriptive status status */}
      <div className="flex items-center gap-2 text-muted text-xs pb-1">
        {isOverload ? (
          <>
            <AlertTriangle className="w-4 h-4 text-status-danger shrink-0" />
            <span className="text-status-danger font-medium">
              Vượt ngưỡng an toàn! Vui lòng tắt bớt thiết bị công suất cao.
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 text-muted shrink-0" />
            <span>Mức sử dụng ổn định (1 điều hòa + tủ lạnh đang chạy)</span>
          </>
        )}
      </div>

      {/* Thin Divider */}
      <div className="h-px w-full bg-border my-1" />

      {/* 2 Metric Columns */}
      <div className="grid grid-cols-2 gap-4 pt-1">
        <div className="flex flex-col">
          <span className="text-xs text-muted">Tiêu thụ hôm nay</span>
          <span className="text-base text-navy font-semibold mt-0.5 tabular-nums">
            {todayKwh.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}{' '}
            <span className="text-xs font-normal text-muted">kWh</span>
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-muted">Tạm tính hôm nay</span>
          <span className="text-base text-navy font-semibold mt-0.5 tabular-nums">
            ~{todayCostVnd.toLocaleString('vi-VN')}{' '}
            <span className="text-xs font-normal text-muted">₫</span>
          </span>
        </div>
      </div>
    </div>
  );
}
