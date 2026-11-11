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
import type { BillingReconciliationPoint } from '@/features/admin/data/sample-portal-data';
import { formatMillionVnd, formatVnd } from '@/features/admin/lib/format';

const reconciliationChartConfig = {
  issuedVnd: {
    label: 'Phát hành',
    color: 'var(--chart-1)',
  },
  collectedVnd: {
    label: 'Thực thu',
    color: 'var(--chart-2)',
  },
} satisfies ChartConfig;

interface BillingReconciliationChartProps {
  data: readonly BillingReconciliationPoint[];
}

export function BillingReconciliationChart({ data }: BillingReconciliationChartProps) {
  const { visibleData, canPrev, canNext, goPrev, goNext } = useMonthWindow(data, 6);
  const firstMonth = visibleData[0]?.month ?? '';
  const lastMonth = visibleData[visibleData.length - 1]?.month ?? '';
  const rangeLabel = firstMonth && lastMonth ? `${firstMonth} – ${lastMonth}` : '—';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Hiển thị 6 tháng mỗi khung; dùng mũi tên để xem các tháng trước.
        </p>
        <MonthWindowNav
          rangeLabel={rangeLabel}
          canPrev={canPrev}
          canNext={canNext}
          onPrev={goPrev}
          onNext={goNext}
        />
      </div>

      <ChartContainer config={reconciliationChartConfig} className="aspect-auto h-[265px] w-full">
        <BarChart
          accessibilityLayer
          data={[...visibleData]}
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
                      {name === 'issuedVnd' ? 'Phát hành' : 'Thực thu'}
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
          <Bar dataKey="issuedVnd" fill="var(--color-issuedVnd)" radius={4} />
          <Bar dataKey="collectedVnd" fill="var(--color-collectedVnd)" radius={4} />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
