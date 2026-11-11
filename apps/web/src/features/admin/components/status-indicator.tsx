import { cn } from '@/lib/utils';

export type StatusTone =
  | 'occupied'
  | 'reserved'
  | 'expiring'
  | 'vacant'
  | 'maintenance'
  | 'overdue'
  | 'neutral';

const TONE_DOT_CLASSES: Record<StatusTone, string> = {
  occupied: 'bg-[var(--status-occupied)]',
  reserved: 'bg-[var(--status-attention)]',
  expiring: 'bg-[var(--status-attention)]',
  vacant: 'bg-[var(--status-neutral)]',
  maintenance: 'bg-[#4f5d66]',
  overdue: 'bg-[var(--status-overdue)]',
  neutral: 'bg-[var(--status-neutral)]',
};

const TONE_TEXT_CLASSES: Record<StatusTone, string> = {
  occupied: 'text-foreground',
  reserved: 'text-foreground',
  expiring: 'text-[var(--status-attention)]',
  vacant: 'text-muted-foreground',
  maintenance: 'text-muted-foreground',
  overdue: 'text-[var(--status-overdue)] font-medium',
  neutral: 'text-muted-foreground',
};

interface StatusIndicatorProps {
  label: string;
  tone: StatusTone;
  className?: string;
}

/** Hiển thị trạng thái bằng chấm tròn nhỏ + nhãn chữ theo docs/DESIGN.md (không dùng pill/badge nền màu). */
export function StatusIndicator({ label, tone, className }: StatusIndicatorProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm', className)}>
      <span
        aria-hidden="true"
        className={cn('size-2 shrink-0 rounded-full', TONE_DOT_CLASSES[tone])}
      />
      <span className={TONE_TEXT_CLASSES[tone]}>{label}</span>
    </span>
  );
}

