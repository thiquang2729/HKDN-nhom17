'use client';

import React, { useState } from 'react';
import type { DailyConsumption, MonthlyConsumption } from '@/lib/resident-energy-data';

interface ConsumptionChartProps {
  daily: DailyConsumption[];
  monthly: MonthlyConsumption[];
  sevenDayTotalKwh?: number;
  sevenDayAverageKwh?: number;
  sevenDayTrendPercent?: number;
}

export function ConsumptionChart({
  daily,
  monthly,
  sevenDayTotalKwh = 46.0,
  sevenDayAverageKwh = 6.0,
  sevenDayTrendPercent = -4,
}: ConsumptionChartProps) {
  const [mode, setMode] = useState<'daily' | 'monthly'>('daily');

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-border flex flex-col gap-2">
      {/* Header and Toggle */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-navy">
          Lịch sử tiêu thụ
        </h2>

        {/* Granularity Toggle */}
        <div className="flex bg-paper border border-border p-0.5 rounded-sm">
          <button
            type="button"
            onClick={() => setMode('daily')}
            className={`px-2.5 py-1 text-xs rounded-sm transition-colors ${
              mode === 'daily'
                ? 'bg-white shadow-xs text-navy font-semibold'
                : 'text-muted hover:text-charcoal'
            }`}
          >
            Theo ngày
          </button>
          <button
            type="button"
            onClick={() => setMode('monthly')}
            className={`px-2.5 py-1 text-xs rounded-sm transition-colors ${
              mode === 'monthly'
                ? 'bg-white shadow-xs text-navy font-semibold'
                : 'text-muted hover:text-charcoal'
            }`}
          >
            Theo tháng
          </button>
        </div>
      </div>

      {/* Inline Chart Header Info */}
      <div className="flex items-center justify-between text-muted text-xs pt-1">
        <span>{mode === 'daily' ? '7 ngày qua (kWh)' : 'Các tháng gần nhất (kWh)'}</span>
        <div className="flex items-center gap-1">
          <span className="w-3 border-t border-dashed border-muted inline-block" />
          <span>
            {mode === 'daily'
              ? `TB: ${sevenDayAverageKwh.toFixed(1).replace('.', ',')} kWh/ngày`
              : 'TB: 130,4 kWh/tháng'}
          </span>
        </div>
      </div>

      {/* SVG Bar Chart matching Stitch code.html */}
      <div className="w-full pt-3 pb-1">
        {mode === 'daily' ? (
          <svg
            aria-label="Biểu đồ cột tiêu thụ điện 7 ngày qua"
            className="w-full h-auto overflow-visible"
            role="img"
            viewBox="0 0 320 135"
          >
            {/* Horizontal Guide Lines */}
            <line stroke="#E4E8EA" strokeWidth="1" x1="20" x2="310" y1="20" y2="20" />
            <line stroke="#E4E8EA" strokeWidth="1" x1="20" x2="310" y1="55" y2="55" />
            <line stroke="#E4E8EA" strokeWidth="1" x1="20" x2="310" y1="90" y2="90" />

            {/* Average line (6.0 kWh -> Y=48 approximately) */}
            <line stroke="#73777d" strokeDasharray="3 3" strokeWidth="1.2" x1="20" x2="310" y1="48" y2="48" />

            {/* Y Axis labels */}
            <text fill="#6E7B84" fontSize="9" textAnchor="end" x="14" y="23">8</text>
            <text fill="#6E7B84" fontSize="9" textAnchor="end" x="14" y="58">5</text>
            <text fill="#6E7B84" fontSize="9" textAnchor="end" x="14" y="93">2</text>

            {/* Bars: [T2: 5.2, T3: 6.1, T4: 7.8, T5: 6.4, T6: 5.9, T7: 8.2, H.nay: 6.4] */}
            {/* T2 (5.2) */}
            <g className="cursor-pointer group">
              <text fill="#6E7B84" fontSize="9" textAnchor="middle" x="42" y="45">5.2</text>
              <rect fill="#18364C" height="40" opacity="0.85" rx="2" width="16" x="34" y="50" />
              <text fill="#6E7B84" fontSize="10" textAnchor="middle" x="42" y="105">T2</text>
            </g>

            {/* T3 (6.1) */}
            <g className="cursor-pointer group">
              <text fill="#6E7B84" fontSize="9" textAnchor="middle" x="84" y="38">6.1</text>
              <rect fill="#18364C" height="47" opacity="0.85" rx="2" width="16" x="76" y="43" />
              <text fill="#6E7B84" fontSize="10" textAnchor="middle" x="84" y="105">T3</text>
            </g>

            {/* T4 (7.8) */}
            <g className="cursor-pointer group">
              <text fill="#6E7B84" fontSize="9" textAnchor="middle" x="126" y="24">7.8</text>
              <rect fill="#18364C" height="61" opacity="0.9" rx="2" width="16" x="118" y="29" />
              <text fill="#6E7B84" fontSize="10" textAnchor="middle" x="126" y="105">T4</text>
            </g>

            {/* T5 (6.4) */}
            <g className="cursor-pointer group">
              <text fill="#6E7B84" fontSize="9" textAnchor="middle" x="168" y="35">6.4</text>
              <rect fill="#18364C" height="50" opacity="0.85" rx="2" width="16" x="160" y="40" />
              <text fill="#6E7B84" fontSize="10" textAnchor="middle" x="168" y="105">T5</text>
            </g>

            {/* T6 (5.9) */}
            <g className="cursor-pointer group">
              <text fill="#6E7B84" fontSize="9" textAnchor="middle" x="210" y="39">5.9</text>
              <rect fill="#18364C" height="46" opacity="0.85" rx="2" width="16" x="202" y="44" />
              <text fill="#6E7B84" fontSize="10" textAnchor="middle" x="210" y="105">T6</text>
            </g>

            {/* T7 (8.2 - Cao nhất) */}
            <g className="cursor-pointer group">
              <text fill="#18364C" fontSize="9" fontWeight="600" textAnchor="middle" x="252" y="21">8.2</text>
              <rect fill="#002135" height="64" rx="2" width="16" x="244" y="26" />
              <text fill="#26343D" fontSize="10" fontWeight="600" textAnchor="middle" x="252" y="105">T7</text>
            </g>

            {/* CN (6.4 - Hôm nay) */}
            <g className="cursor-pointer group">
              <text fill="#18364C" fontSize="9" fontWeight="600" textAnchor="middle" x="294" y="35">6.4</text>
              <rect fill="#18364C" height="50" rx="2" width="16" x="286" y="40" />
              <text fill="#18364C" fontSize="10" fontWeight="600" textAnchor="middle" x="294" y="105">H.nay</text>
            </g>
          </svg>
        ) : (
          <svg
            aria-label="Biểu đồ cột tiêu thụ điện theo tháng"
            className="w-full h-auto overflow-visible"
            role="img"
            viewBox="0 0 320 135"
          >
            {/* Horizontal Guide Lines */}
            <line stroke="#E4E8EA" strokeWidth="1" x1="20" x2="310" y1="20" y2="20" />
            <line stroke="#E4E8EA" strokeWidth="1" x1="20" x2="310" y1="55" y2="55" />
            <line stroke="#E4E8EA" strokeWidth="1" x1="20" x2="310" y1="90" y2="90" />

            {/* Average line for monthly (130 kWh -> Y=44) */}
            <line stroke="#73777d" strokeDasharray="3 3" strokeWidth="1.2" x1="20" x2="310" y1="44" y2="44" />

            {/* Y Axis labels */}
            <text fill="#6E7B84" fontSize="9" textAnchor="end" x="14" y="23">200</text>
            <text fill="#6E7B84" fontSize="9" textAnchor="end" x="14" y="58">100</text>
            <text fill="#6E7B84" fontSize="9" textAnchor="end" x="14" y="93">0</text>

            {/* Bars for 4 months */}
            {monthly.map((m, idx) => {
              const xPos = 55 + idx * 65;
              const barHeight = Math.max(15, (m.kwh / 200) * 70);
              const yPos = 90 - barHeight;
              const isCurr = m.isCurrent;

              return (
                <g key={m.monthLabel} className="cursor-pointer group">
                  <text
                    fill={isCurr ? '#18364C' : '#6E7B84'}
                    fontSize="9"
                    fontWeight={isCurr ? '600' : '400'}
                    textAnchor="middle"
                    x={xPos + 12}
                    y={yPos - 5}
                  >
                    {m.kwh}
                  </text>
                  <rect
                    fill={isCurr ? '#002135' : '#18364C'}
                    height={barHeight}
                    opacity={isCurr ? 1 : 0.85}
                    rx="2"
                    width="24"
                    x={xPos}
                    y={yPos}
                  />
                  <text
                    fill={isCurr ? '#18364C' : '#6E7B84'}
                    fontSize="10"
                    fontWeight={isCurr ? '600' : '400'}
                    textAnchor="middle"
                    x={xPos + 12}
                    y="105"
                  >
                    {m.monthLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Period Summary Footer */}
      <div className="flex items-center justify-between text-muted text-xs border-t border-border pt-2 mt-1">
        {mode === 'daily' ? (
          <>
            <span>
              Tổng cộng 7 ngày: <strong className="text-navy font-semibold">{sevenDayTotalKwh.toFixed(1).replace('.', ',')} kWh</strong>
            </span>
            <span className="text-status-success font-medium">
              Giảm {Math.abs(sevenDayTrendPercent)}% so với tuần trước
            </span>
          </>
        ) : (
          <>
            <span>
              Tổng cộng 4 tháng: <strong className="text-navy font-semibold">521,5 kWh</strong>
            </span>
            <span className="text-status-success font-medium">
              Tiết kiệm 8%
            </span>
          </>
        )}
      </div>
    </div>
  );
}
