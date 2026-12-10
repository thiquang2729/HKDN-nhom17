import * as React from 'react';
import { CartesianGrid, Dot, Line, LineChart, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { MonthWindowNav, useMonthWindow } from '@/features/admin/components/month-window-nav';
import type { UtilitySeriesPoint } from '@/features/admin/data/sample-portal-data';
import { formatNumber } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type UtilityFilter = 'both' | 'electricity' | 'water';

const utilityChartConfig = {
  electricityKwh: {
    label: 'Điện (kWh)',
    color: 'var(--chart-3)',
  },
  waterCubicMeters: {
    label: 'Nước (m³)',
    color: 'var(--chart-4)',
  },
} satisfies ChartConfig;

const FILTER_OPTIONS: readonly { value: UtilityFilter; label: string }[] = [
  { value: 'both', label: 'Điện & nước' },
  { value: 'electricity', label: 'Chỉ điện (kWh)' },
  { value: 'water', label: 'Chỉ nước (m³)' },
];

interface UtilityConsumptionChartProps {
  data: readonly UtilitySeriesPoint[];
  showMonthNavigation?: boolean;
  showControls?: boolean;
}

function renderUtilityDot(
  keyPrefix: string,
  baseColor: string,
  peakColor: string,
) {
  return ({
    payload,
    cx,
    cy,
  }: {
    payload?: unknown;
    cx?: number | undefined;
    cy?: number | undefined;
  }) => {
    const point = payload as UtilitySeriesPoint | undefined;
    const key = `${keyPrefix}-${point?.month ?? 'unknown'}`;
    if (cx === undefined || cy === undefined) {
      return <g key={key} />;
    }

    return (
      <Dot
        key={key}
        r={point?.isPeak ? 6 : 4}
        cx={cx}
        cy={cy}
        fill={point?.isPeak ? peakColor : baseColor}
        stroke="#ffffff"
        strokeWidth={1.5}
      />
    );
  };
}

export function UtilityConsumptionChart({ data, showMonthNavigation = true, showControls = true }: UtilityConsumptionChartProps) {
  const [filter, setFilter] = React.useState<UtilityFilter>('both');
  const { visibleData: monthWindow, canPrev, canNext, goPrev, goNext } = useMonthWindow(data, 6);
  const visibleData = showMonthNavigation ? monthWindow : data;
  const firstMonth = visibleData[0]?.month ?? '';
  const lastMonth = visibleData[visibleData.length - 1]?.month ?? '';
  const rangeLabel = firstMonth && lastMonth ? `${firstMonth} – ${lastMonth}` : '—';

  const showElectricity = filter === 'both' || filter === 'electricity';
  const showWater = filter === 'both' || filter === 'water';
  const peakMonth = visibleData.find((item) => item.isPeak)?.month ?? null;

  return (
    <div className="space-y-3">
      {showControls && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {peakMonth ? (
              <>
                Mốc <span className="font-medium text-foreground">{peakMonth}</span> là đỉnh tiêu thụ điện trong giai đoạn này.
              </>
            ) : (
              'Tổng hợp sản lượng điện và nước từ chỉ số nhập tay.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {showMonthNavigation && (
              <MonthWindowNav
                rangeLabel={rangeLabel}
                canPrev={canPrev}
                canNext={canNext}
                onPrev={goPrev}
                onNext={goNext}
              />
            )}
            <div
              role="group"
              aria-label="Chọn loại tiện ích hiển thị"
              className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
            >
              {FILTER_OPTIONS.map((option) => {
                const active = filter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(option.value)}
                    className={cn(
                      'rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <ChartContainer config={utilityChartConfig} className="aspect-auto h-[250px] w-full">
        <LineChart accessibilityLayer data={[...visibleData]} margin={{ top: 16, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            tickMargin={10}
            axisLine={false}
            tickFormatter={(value: string) =>
              peakMonth && value === peakMonth ? `${value} (Đỉnh)` : value
            }
          />
          <YAxis
            yAxisId="left"
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          {filter === 'both' && (
            <YAxis
              yAxisId="right"
              orientation="right"
              tickLine={false}
              axisLine={false}
              width={40}
              tickFormatter={(value: number) => formatNumber(value)}
            />
          )}
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                indicator="line"
                formatter={(value, name) => (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">
                      {name === 'electricityKwh' ? 'Điện' : 'Nước'}
                    </span>
                    <span className="font-mono font-medium text-foreground tabular-nums">
                      {formatNumber(Number(value))}{' '}
                      {name === 'electricityKwh' ? 'kWh' : 'm³'}
                    </span>
                  </div>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />

          {showElectricity && (
            <Line
              yAxisId="left"
              dataKey="electricityKwh"
              type="natural"
              stroke="var(--color-electricityKwh)"
              strokeWidth={2}
              dot={renderUtilityDot('elec', 'var(--color-electricityKwh)', 'var(--status-overdue)')}
            />
          )}

          {showWater && (
            <Line
              yAxisId={filter === 'both' ? 'right' : 'left'}
              dataKey="waterCubicMeters"
              type="natural"
              stroke="var(--color-waterCubicMeters)"
              strokeWidth={2}
              dot={renderUtilityDot('water', 'var(--color-waterCubicMeters)', 'var(--chart-1)')}
            />
          )}
        </LineChart>
      </ChartContainer>
    </div>
  );
}
