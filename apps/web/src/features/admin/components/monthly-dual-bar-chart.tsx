import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { MonthWindowNav, useMonthWindow } from '@/features/admin/components/month-window-nav';
import { formatMillionVnd, formatVnd } from '@/features/admin/lib/format';

interface MonthlyDualBarChartProps<T extends { month: string }> {
  data: readonly T[];
  primaryKey: keyof T & string;
  secondaryKey: keyof T & string;
  config: ChartConfig;
  hintText?: string;
}

export function MonthlyDualBarChart<T extends { month: string }>({
  data,
  primaryKey,
  secondaryKey,
  config,
  hintText = 'Hiển thị 6 tháng mỗi khung; dùng mũi tên để xem các tháng trước.',
}: MonthlyDualBarChartProps<T>) {
  const { visibleData, canPrev, canNext, goPrev, goNext } = useMonthWindow(data, 6);
  const firstMonth = visibleData[0]?.month ?? '';
  const lastMonth = visibleData[visibleData.length - 1]?.month ?? '';
  const rangeLabel = firstMonth && lastMonth ? `${firstMonth} – ${lastMonth}` : '—';

  const primaryKeyName: string = primaryKey;
  const secondaryKeyName: string = secondaryKey;
  const primaryLabel = config[primaryKeyName]?.label ?? primaryKeyName;
  const secondaryLabel = config[secondaryKeyName]?.label ?? secondaryKeyName;

  const chartRows: Array<Record<string, string | number>> = visibleData.map((item) => ({
    month: item.month,
    [primaryKeyName]: Number(item[primaryKey]),
    [secondaryKeyName]: Number(item[secondaryKey]),
  }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{hintText}</p>
        <MonthWindowNav
          rangeLabel={rangeLabel}
          canPrev={canPrev}
          canNext={canNext}
          onPrev={goPrev}
          onNext={goNext}
        />
      </div>

      <ChartContainer config={config} className="aspect-auto h-[265px] w-full">
        <BarChart
          accessibilityLayer
          data={chartRows}
          barSize={30}
          barGap={4}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            tickMargin={10}
            axisLine={false}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tickFormatter={(value: number) => formatMillionVnd(value)}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value, name) => (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">
                      {name === primaryKey ? primaryLabel : secondaryLabel}
                    </span>
                    <span className="font-mono font-medium text-foreground tabular-nums">
                      {formatVnd(Number(value))}
                    </span>
                  </div>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar<Record<string, string | number>>
            dataKey={primaryKeyName}
            fill={`var(--color-${primaryKeyName})`}
            radius={4}
          />
          <Bar<Record<string, string | number>>
            dataKey={secondaryKeyName}
            fill={`var(--color-${secondaryKeyName})`}
            radius={4}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
