import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  formatMonthRangeLabel,
  MonthWindowNav,
  useMonthWindow,
} from '@/features/admin/components/month-window-nav';
import { formatMillionVnd, formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

interface MonthlyDualBarChartProps<T extends { month: string }> {
  data: readonly T[];
  primaryKey: keyof T & string;
  secondaryKey: keyof T & string;
  config: ChartConfig;
  hintText?: string;
  showToolbar?: boolean;
  heightClassName?: string;
  variant?: 'bar' | 'line';
}

export function MonthlyDualBarChart<T extends { month: string }>({
  data,
  primaryKey,
  secondaryKey,
  config,
  hintText = 'Hiển thị 6 tháng mỗi khung; dùng mũi tên để xem các tháng trước.',
  showToolbar = true,
  heightClassName = 'h-[260px]',
  variant = 'bar',
}: MonthlyDualBarChartProps<T>) {
  const { visibleData, canPrev, canNext, goPrev, goNext } = useMonthWindow(
    data,
    showToolbar ? 6 : data.length,
  );
  const rowsToRender = showToolbar ? visibleData : data;
  const rangeLabel = formatMonthRangeLabel(rowsToRender);

  const primaryKeyName: string = primaryKey;
  const secondaryKeyName: string = secondaryKey;
  const primaryLabel = config[primaryKeyName]?.label ?? primaryKeyName;
  const secondaryLabel = config[secondaryKeyName]?.label ?? secondaryKeyName;

  const chartRows: Array<Record<string, string | number>> = rowsToRender.map((item) => ({
    month: item.month,
    [primaryKeyName]: Number(item[primaryKey]),
    [secondaryKeyName]: Number(item[secondaryKey]),
  }));

  return (
    <div className="space-y-3">
      {showToolbar && (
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
      )}

      <ChartContainer
        config={config}
        className={cn('aspect-auto w-full', heightClassName)}
      >
        {variant === 'line' ? (
          <LineChart
            accessibilityLayer
            data={chartRows}
            margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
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
            <Line
              type="monotone"
              dataKey={primaryKeyName}
              stroke={`var(--color-${primaryKeyName})`}
              strokeWidth={2.5}
              dot={{ r: 4, fill: `var(--color-${primaryKeyName})` }}
              activeDot={{ r: 6 }}
            />
            <Line
              type="monotone"
              dataKey={secondaryKeyName}
              stroke={`var(--color-${secondaryKeyName})`}
              strokeWidth={2.5}
              dot={{ r: 4, fill: `var(--color-${secondaryKeyName})` }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        ) : (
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
        )}
      </ChartContainer>
    </div>
  );
}
