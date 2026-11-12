import * as React from 'react';
import { Label, Pie, PieChart, Sector } from 'recharts';
import type { PieSectorShapeProps } from 'recharts/types/polar/Pie';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { cn } from '@/lib/utils';

export interface DonutSliceItem {
  key: string;
  label: string;
  shortLabel?: string;
  value: number;
  fill: string;
}

interface ActiveDonutChartProps {
  items: readonly DonutSliceItem[];
  config: ChartConfig;
  centerLabel: string;
  formatValue: (value: number) => string;
  formatCenterValue?: (item: DonutSliceItem, total: number) => string;
  showShare?: boolean;
  selectedKey?: string | null;
  onSelectKey?: (key: string) => void;
}

function resolveSliceColor(config: ChartConfig, item: DonutSliceItem): string {
  const entry = config[item.key];
  if (entry?.color) return entry.color;
  if (entry?.theme?.light) return entry.theme.light;
  return item.fill;
}

export function ActiveDonutChart({
  items,
  config,
  centerLabel,
  formatValue,
  formatCenterValue,
  showShare = true,
  selectedKey,
  onSelectKey,
}: ActiveDonutChartProps) {
  const [internalIndex, setInternalIndex] = React.useState(0);

  const total = React.useMemo(
    () => items.reduce((sum, item) => sum + item.value, 0),
    [items],
  );

  const selectedIndex = React.useMemo(() => {
    if (!selectedKey) return internalIndex;
    const found = items.findIndex((item) => item.key === selectedKey);
    return found >= 0 ? found : internalIndex;
  }, [items, selectedKey, internalIndex]);

  const nonZeroCount = React.useMemo(
    () => items.filter((item) => item.value > 0).length,
    [items],
  );
  const activeItem = items[selectedIndex] ?? items[0];
  const centerValueText = activeItem
    ? formatCenterValue
      ? formatCenterValue(activeItem, total)
      : formatValue(activeItem.value)
    : '—';
  const centerSubLabel = activeItem?.shortLabel ?? centerLabel;

  const handleSelect = (index: number) => {
    setInternalIndex(index);
    const target = items[index];
    if (target && onSelectKey) {
      onSelectKey(target.key);
    }
  };

  return (
    <div className="@container">
      <div className="grid items-center gap-5 @md:grid-cols-[196px_minmax(0,1fr)]">
        <ChartContainer
          config={config}
          className="mx-auto aspect-square h-[188px] max-h-[188px] w-[188px]"
        >
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  hideLabel
                  nameKey="key"
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">
                        {config[String(name)]?.label ?? String(name)}
                      </span>
                      <span className="font-mono font-medium text-foreground tabular-nums">
                        {formatValue(Number(value))}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Pie
              data={[...items]}
              dataKey="value"
              nameKey="key"
              startAngle={90}
              endAngle={-270}
              innerRadius={56}
              outerRadius={78}
              paddingAngle={nonZeroCount > 1 ? 2 : 0}
              cornerRadius={3}
              strokeWidth={0}
              onClick={(_, index) => handleSelect(index)}
              shape={({
                index,
                outerRadius = 0,
                cx,
                cy,
                innerRadius,
                startAngle,
                endAngle,
                fill,
                cornerRadius,
              }: PieSectorShapeProps) => (
                <Sector
                  cx={cx}
                  cy={cy}
                  innerRadius={innerRadius}
                  outerRadius={index === selectedIndex ? outerRadius + 5 : outerRadius}
                  startAngle={startAngle}
                  endAngle={endAngle}
                  {...(fill !== undefined ? { fill } : {})}
                  {...(cornerRadius !== undefined ? { cornerRadius } : {})}
                />
              )}
            >
              <Label
                content={({ viewBox }) => {
                  if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy ?? 0) - 6}
                          className={cn(
                            'fill-foreground font-semibold tabular-nums',
                            centerValueText.length > 8 ? 'text-base' : 'text-2xl',
                          )}
                        >
                          {centerValueText}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy ?? 0) + 16}
                          className="fill-muted-foreground text-[11px] font-medium"
                        >
                          {centerSubLabel}
                        </tspan>
                      </text>
                    );
                  }
                  return null;
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>

        <div className="w-full space-y-2" role="list" aria-label={centerLabel}>
          {items.map((item, index) => {
            const isActive = index === selectedIndex;
            const share = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0';
            const dotColor = resolveSliceColor(config, item);

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(index)}
                aria-pressed={isActive}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'border-primary/25 bg-accent/70 text-foreground'
                    : 'border-border/70 bg-card hover:border-border hover:bg-muted/40',
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span
                    className={cn(
                      'truncate',
                      isActive ? 'font-medium text-foreground' : 'text-foreground/90',
                    )}
                  >
                    {item.label}
                  </span>
                </span>

                <span className="flex shrink-0 items-baseline gap-2.5 tabular-nums">
                  {showShare && (
                    <span className="text-xs text-muted-foreground">{share}%</span>
                  )}
                  <span className="font-semibold text-foreground">
                    {formatValue(item.value)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
