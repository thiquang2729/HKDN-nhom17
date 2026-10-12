'use client';

import React, { useState, useEffect } from 'react';
import { residentEnergyStore, type ResidentEnergyState } from '@/lib/resident-energy-data';
import { LiveDemandCard } from '@/components/energy/LiveDemandCard';
import { TariffProjectionCard } from '@/components/energy/TariffProjectionCard';
import { ConsumptionChart } from '@/components/energy/ConsumptionChart';
import { DiagnosticsCard } from '@/components/energy/DiagnosticsCard';

export default function ResidentEnergyPage() {
  const [data, setData] = useState<ResidentEnergyState>(residentEnergyStore.getState());

  useEffect(() => {
    const update = () => setData(residentEnergyStore.getState());
    update();
    const unsubscribe = residentEnergyStore.subscribe(update);
    return () => unsubscribe();
  }, []);

  return (
    <div className="flex flex-col gap-4 max-w-md mx-auto text-charcoal">
      {/* Live Status Context Header matching Stitch */}
      <div className="flex items-center justify-between px-1 text-muted text-xs">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              data.isOnline ? 'bg-status-success animate-pulse' : 'bg-status-warning'
            }`}
          />
          <span className="text-charcoal font-medium">
            {data.isOnline ? 'Trực tiếp (WebSocket Live)' : 'Mất kết nối thiết bị'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => residentEnergyStore.toggleOnline()}
            className="text-[10px] text-muted hover:text-navy px-1.5 py-0.5 bg-white border border-border rounded-sm transition-colors"
            title="Bấm để mô phỏng trạng thái Online/Offline"
          >
            {data.isOnline ? 'Mô phỏng: Online' : 'Mô phỏng: Offline'}
          </button>
          <span className="text-[11px] text-muted">
            Cập nhật {data.lastUpdatedTime}
          </span>
        </div>
      </div>

      {/* Primary Live Power Card */}
      <LiveDemandCard
        powerW={data.currentPowerW}
        todayKwh={data.todayKwh}
        todayCostVnd={data.todayCostVnd}
        isOnline={data.isOnline}
      />

      {/* Tariff Projection Card */}
      <TariffProjectionCard
        monthKwh={data.monthKwh}
        projectedCostVnd={data.monthProjectedCostVnd}
        tiers={data.tariffTiers}
        currentTierNumber={data.currentTierNumber}
        totalTiers={data.totalTiers}
        remainingKwh={data.kwhRemainingToNextTier}
        nextTierRateVnd={data.nextTierRateVnd}
      />

      {/* Usage History Card (with SVG Bar Chart & Granularity Toggle) */}
      <ConsumptionChart
        daily={data.dailyHistory}
        monthly={data.monthlyHistory}
        sevenDayTotalKwh={data.sevenDayTotalKwh}
        sevenDayAverageKwh={data.sevenDayAverageKwh}
        sevenDayTrendPercent={data.sevenDayTrendPercent}
      />

      {/* Technical Diagnostics & Smart Tips Card */}
      <DiagnosticsCard meterCode={data.meterCode} />
    </div>
  );
}
