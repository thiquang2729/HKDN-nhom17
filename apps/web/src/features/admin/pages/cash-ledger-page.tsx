import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import {
  CASH_LEDGER_SAMPLE_ITEMS,
  FACILITY_SUMMARY,
} from '@/features/admin/data/sample-portal-data';
import { formatSignedVnd, formatVnd } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type LedgerFilter = 'all' | 'in' | 'out';

const FILTER_OPTIONS: readonly { value: LedgerFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in', label: 'Thu tiền' },
  { value: 'out', label: 'Chi trả' },
];

export function CashLedgerPage() {
  const [filter, setFilter] = React.useState<LedgerFilter>('all');

  const totalInVnd = CASH_LEDGER_SAMPLE_ITEMS.filter((e) => e.direction === 'in').reduce(
    (sum, e) => sum + e.amountVnd,
    0,
  );
  const totalOutVnd = CASH_LEDGER_SAMPLE_ITEMS.filter((e) => e.direction === 'out').reduce(
    (sum, e) => sum + e.amountVnd,
    0,
  );

  const visibleEntries =
    filter === 'all'
      ? CASH_LEDGER_SAMPLE_ITEMS
      : CASH_LEDGER_SAMPLE_ITEMS.filter((entry) => entry.direction === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Sổ quỹ thu chi · {FACILITY_SUMMARY.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ghi nhận thu/chi thủ công kèm chứng từ đối soát (append-only, chỉ dành cho admin).
          </p>
        </div>
      </div>

      <SampleDataNotice context="B09 / FR.09.4.1 · Sổ quỹ thu chi" />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng thu theo các bút toán gần nhất</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-occupied)] tabular-nums">
              +{formatVnd(totalInVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Bao gồm thu tiền hóa đơn và cọc hợp đồng xác nhận thủ công.
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Tổng chi theo các bút toán gần nhất</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
              -{formatVnd(totalOutVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Các khoản chi vận hành và chi phí sửa chữa tòa nhà có chứng từ.
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Sổ Quỹ Thu - Chi Vận Hành Gần Nhất</CardTitle>
            <CardDescription>
              Các giao dịch tiền mặt và chuyển khoản được nhân viên xác nhận thủ công kèm chứng từ.
            </CardDescription>
          </div>
          <div
            role="group"
            aria-label="Lọc loại giao dịch sổ quỹ"
            className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
          >
            {FILTER_OPTIONS.map((option) => {
              const selected = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilter(option.value)}
                  className={cn(
                    'rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <Table aria-label="Bảng sổ quỹ thu chi">
            <TableHeader>
              <TableRow>
                <TableHead>Ngày ghi nhận</TableHead>
                <TableHead>Loại giao dịch</TableHead>
                <TableHead>Danh mục chi tiết</TableHead>
                <TableHead className="text-right">Số tiền phát sinh</TableHead>
                <TableHead>Người thực hiện</TableHead>
                <TableHead>Chứng từ đối soát</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleEntries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {entry.occurredAt}
                  </TableCell>
                  <TableCell>
                    <StatusIndicator
                      label={entry.direction === 'in' ? 'Thu tiền' : 'Chi trả'}
                      tone={entry.direction === 'in' ? 'occupied' : 'overdue'}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground">{entry.description}</div>
                    <div className="text-xs text-muted-foreground">
                      {entry.detail} · {entry.channelLabel}
                    </div>
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right font-medium tabular-nums',
                      entry.direction === 'in'
                        ? 'text-[var(--status-occupied)]'
                        : 'text-[var(--status-overdue)]',
                    )}
                  >
                    {formatSignedVnd(entry.amountVnd, entry.direction)}
                  </TableCell>
                  <TableCell>{entry.actorName}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {entry.evidenceCode}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

