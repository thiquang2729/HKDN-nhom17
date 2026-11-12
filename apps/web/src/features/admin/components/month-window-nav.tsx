import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function useMonthWindow<T>(data: readonly T[], windowSize = 6) {
  const safeWindowSize = Math.max(1, Math.min(windowSize, data.length));
  const [endIndex, setEndIndex] = React.useState(data.length);

  React.useEffect(() => {
    setEndIndex(data.length);
  }, [data.length]);

  const clampedEnd = Math.min(Math.max(safeWindowSize, endIndex), data.length);
  const startIndex = Math.max(0, clampedEnd - safeWindowSize);
  const visibleData = React.useMemo(
    () => data.slice(startIndex, clampedEnd),
    [data, startIndex, clampedEnd],
  );

  const canPrev = startIndex > 0;
  const canNext = clampedEnd < data.length;

  const goPrev = React.useCallback(() => {
    setEndIndex((prev) => Math.max(safeWindowSize, prev - 1));
  }, [safeWindowSize]);

  const goNext = React.useCallback(() => {
    setEndIndex((prev) => Math.min(data.length, prev + 1));
  }, [data.length]);

  return {
    visibleData,
    canPrev,
    canNext,
    goPrev,
    goNext,
  };
}

export function formatMonthRangeLabel<T extends { month: string }>(
  visibleData: readonly T[],
): string {
  const firstMonth = visibleData[0]?.month ?? '';
  const lastMonth = visibleData[visibleData.length - 1]?.month ?? '';
  return firstMonth && lastMonth ? `${firstMonth} – ${lastMonth}` : '—';
}

interface MonthWindowNavProps {
  rangeLabel: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

export function MonthWindowNav({
  rangeLabel,
  canPrev,
  canNext,
  onPrev,
  onNext,
}: MonthWindowNavProps) {
  return (
    <div
      role="group"
      aria-label="Điều hướng khoảng tháng"
      className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-0.5"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        disabled={!canPrev}
        onClick={onPrev}
        aria-label="Xem tháng trước"
        title="Xem tháng trước"
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <span className="min-w-[104px] px-1.5 text-center text-xs font-medium text-foreground tabular-nums">
        {rangeLabel}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        disabled={!canNext}
        onClick={onNext}
        aria-label="Xem tháng sau"
        title="Xem tháng sau"
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}

