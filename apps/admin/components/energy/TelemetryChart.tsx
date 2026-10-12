import React from 'react';

interface TelemetryChartProps {
  currentPowerW: number;
  thresholdW?: number;
  isOverload?: boolean;
  timeLabel?: string;
  className?: string;
}

export function TelemetryChart({
  currentPowerW,
  thresholdW = 3500,
  isOverload = false,
  timeLabel = 'Hôm nay',
  className = '',
}: TelemetryChartProps) {
  // Peak coordinate calculation
  const isHigh = currentPowerW > thresholdW;
  const peakY = isHigh ? 14 : 38;

  return (
    <div className={`p-3 rounded-sm bg-paper border border-border ${className}`}>
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="font-medium text-charcoal flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-navy" />
          Biểu đồ phụ tải 24h
        </span>
        <span className="text-[11px] text-muted">{timeLabel}</span>
      </div>

      <div className="w-full h-28 relative pt-1">
        <svg
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
          viewBox="0 0 320 90"
        >
          {/* Threshold reference line */}
          <line
            x1="0"
            y1="34"
            x2="320"
            y2="34"
            stroke="#D32F2F"
            strokeWidth="1"
            strokeDasharray="3,3"
            opacity="0.6"
          />
          <text
            x="316"
            y="30"
            textAnchor="end"
            fontSize="8"
            fontWeight="600"
            fill="#D32F2F"
          >
            Ngưỡng an toàn: {thresholdW.toLocaleString('vi-VN')} W
          </text>

          {/* Gradient definitions */}
          <defs>
            <linearGradient id="loadChartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={isOverload ? '#D32F2F' : '#18364C'}
                stopOpacity="0.2"
              />
              <stop offset="100%" stopColor="#18364C" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Area fill */}
          <path
            d={`M 0,75 L 30,72 L 60,70 L 90,68 L 120,62 L 150,55 L 180,48 L 210,40 L 240,${peakY} L 270,50 L 300,52 L 320,54 L 320,85 L 0,85 Z`}
            fill="url(#loadChartGradient)"
          />

          {/* Line profile */}
          <path
            d={`M 0,75 L 30,72 L 60,70 L 90,68 L 120,62 L 150,55 L 180,48 L 210,40 L 240,${peakY} L 270,50 L 300,52 L 320,54`}
            fill="none"
            stroke="#18364C"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Peak spike marker */}
          <circle
            cx="240"
            cy={peakY}
            r="4"
            fill={isOverload ? '#D32F2F' : '#18364C'}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x="240"
            y={peakY - 6}
            textAnchor="middle"
            fontSize="8"
            fontWeight="bold"
            fill={isOverload ? '#D32F2F' : '#18364C'}
          >
            09:15 · {currentPowerW.toLocaleString('vi-VN')} W
          </text>
        </svg>
      </div>

      <div className="flex justify-between text-[10px] text-muted pt-1">
        <span>00:00</span>
        <span>06:00</span>
        <span className={isOverload ? 'text-status-danger font-semibold' : ''}>
          09:15 (Đỉnh)
        </span>
        <span>12:00</span>
        <span>18:00</span>
      </div>
    </div>
  );
}
