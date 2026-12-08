import type { ChartConfig } from '@/components/ui/chart';
import { MonthlyDualBarChart } from '@/features/admin/components/monthly-dual-bar-chart';
import type { BillingReconciliationPoint } from '@/features/admin/data/sample-portal-data';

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
  showToolbar?: boolean;
  heightClassName?: string;
  variant?: 'bar' | 'line';
}

export function BillingReconciliationChart({
  data,
  showToolbar = true,
  heightClassName = 'h-[260px]',
  variant = 'bar',
}: BillingReconciliationChartProps) {
  return (
    <MonthlyDualBarChart
      data={data}
      primaryKey="issuedVnd"
      secondaryKey="collectedVnd"
      config={reconciliationChartConfig}
      showToolbar={showToolbar}
      heightClassName={heightClassName}
      variant={variant}
    />
  );
}
