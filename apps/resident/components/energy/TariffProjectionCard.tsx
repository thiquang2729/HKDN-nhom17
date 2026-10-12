import React from 'react';
import { Info } from 'lucide-react';
import type { TariffTier } from '@/lib/resident-energy-data';

interface TariffProjectionCardProps {
  monthKwh: number;
  projectedCostVnd: number;
  tiers: TariffTier[];
  currentTierNumber: number;
  totalTiers?: number;
  remainingKwh: number;
  nextTierRateVnd?: number;
}

export function TariffProjectionCard({
  monthKwh,
  projectedCostVnd,
  currentTierNumber,
  totalTiers = 6,
  remainingKwh,
  nextTierRateVnd = 3100,
}: TariffProjectionCardProps) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-border flex flex-col gap-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-navy">
          Dự báo tiền điện kỳ 10/2026
        </h2>
        <span className="text-[11px] text-muted">Chu kỳ: 01-31/10</span>
      </div>

      {/* Amount and accumulated */}
      <div className="flex items-baseline gap-2 pt-1">
        <span className="text-[28px] font-bold text-navy tracking-tight tabular-nums">
          {projectedCostVnd.toLocaleString('vi-VN')} ₫
        </span>
        <span className="text-xs text-muted">
          (Đã tích lũy {monthKwh} kWh)
        </span>
      </div>

      {/* Tier Progress Indicator */}
      <div className="flex flex-col gap-1.5 mt-2">
        <div className="flex justify-between items-center text-muted text-[11px]">
          <span>Tiến trình bậc thang lũy tiến</span>
          <span className="text-navy font-semibold">
            Bậc {currentTierNumber} / {totalTiers}
          </span>
        </div>

        {/* Segmented Bar */}
        <div className="w-full h-2.5 bg-paper rounded-sm overflow-hidden flex gap-0.5 border border-border/40">
          <div className="h-full bg-navy" style={{ width: '25%' }} title="Bậc 1: 0-50 kWh" />
          <div className="h-full bg-navy" style={{ width: '25%' }} title="Bậc 2: 51-100 kWh" />
          <div className="h-full bg-navy" style={{ width: '21%' }} title="Bậc 3: 101-200 kWh (đang ở 142 kWh)" />
          <div className="h-full bg-[#e1e3e4] flex-1" title="Bậc 3 còn lại" />
        </div>

        {/* Tier Descriptions */}
        <div className="grid grid-cols-3 text-center pt-1 text-[11px] text-muted">
          <div className="text-left">
            <p className="font-medium text-charcoal">Bậc 1 (0-50)</p>
            <p className="text-[10px] text-muted">1.800 đ</p>
          </div>
          <div className="text-center">
            <p className="font-medium text-charcoal">Bậc 2 (51-100)</p>
            <p className="text-[10px] text-muted">2.100 đ</p>
          </div>
          <div className="text-right">
            <p className="font-medium text-navy">Bậc 3 (101-200)</p>
            <p className="text-[10px] text-navy font-medium">2.600 đ • Đang áp dụng</p>
          </div>
        </div>
      </div>

      {/* Smart Tip Box */}
      <div className="flex items-center gap-1.5 pt-2 text-muted text-xs bg-paper p-2 rounded-sm border border-border/60">
        <Info className="w-4 h-4 text-status-warning shrink-0" />
        <span>
          Còn <strong className="text-navy font-semibold">{remainingKwh} kWh</strong> nữa sẽ chạm mức Bậc 4 ({nextTierRateVnd.toLocaleString('vi-VN')} đ/kWh).
        </span>
      </div>
    </div>
  );
}
