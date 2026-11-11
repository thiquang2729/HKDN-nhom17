import { useOutletContext } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import {
  FACILITY_SUMMARY,
  INVOICE_SAMPLE_ITEMS,
} from '@/features/admin/data/sample-portal-data';
import { formatVnd } from '@/features/admin/lib/format';

export function DebtsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const debtItems = INVOICE_SAMPLE_ITEMS.filter((invoice) => invoice.outstandingVnd > 0);
  const overdueItems = debtItems.filter((invoice) => invoice.status === 'overdue');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Công nợ & theo dõi quá hạn · {FACILITY_SUMMARY.periodLabel}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi số còn phải thu sau các khoản thanh toán đã phân bổ về từng hóa đơn gốc.
          </p>
        </div>
      </div>

      <SampleDataNotice context="B09 · Công nợ" />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Hóa đơn còn nợ</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{debtItems.length} hóa đơn</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Số dư nợ tính trực tiếp từ hóa đơn gốc trừ phân bổ hợp lệ.
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Hóa đơn quá hạn</CardDescription>
            <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
              {overdueItems.length} hóa đơn
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Ưu tiên nhắc nợ thủ công và kiểm tra biên lai thu.
          </CardContent>
        </Card>

        {role === 'admin' && (
          <Card className="shadow-none">
            <CardHeader className="pb-2">
              <CardDescription>Tổng công nợ tồn đọng</CardDescription>
              <CardTitle className="text-2xl text-[var(--status-overdue)] tabular-nums">
                {formatVnd(FACILITY_SUMMARY.totalOutstandingVnd)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Tổng hợp công nợ cơ sở chỉ hiển thị đầy đủ cho vai trò admin.
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">Danh sách hóa đơn còn phải thu</CardTitle>
          <CardDescription>
            Mỗi khoản thu thủ công được ghi nhận và phân bổ trực tiếp về hóa đơn gốc tương ứng.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <Table aria-label="Bảng theo dõi công nợ hóa đơn">
            <TableHeader>
              <TableRow>
                <TableHead>Hóa đơn gốc</TableHead>
                <TableHead>Phòng</TableHead>
                <TableHead>Người trả chính</TableHead>
                <TableHead>Hạn thanh toán</TableHead>
                <TableHead>Tình trạng</TableHead>
                <TableHead className="text-right">Tổng hóa đơn</TableHead>
                <TableHead className="text-right">Đã phân bổ</TableHead>
                <TableHead className="text-right">Còn nợ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {debtItems.map((item) => {
                const tone: StatusTone =
                  item.status === 'overdue'
                    ? 'overdue'
                    : item.status === 'partially_paid'
                      ? 'expiring'
                      : 'neutral';
                const statusLabel =
                  item.status === 'overdue'
                    ? `Quá hạn ${item.overdueDays} ngày`
                    : item.status === 'partially_paid'
                      ? 'Thu một phần'
                      : 'Chưa quá hạn';

                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs font-medium text-foreground">
                      {item.invoiceNumber}
                    </TableCell>
                    <TableCell className="font-medium tabular-nums">{item.roomCode}</TableCell>
                    <TableCell>{item.primaryPayer}</TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">{item.dueOn}</TableCell>
                    <TableCell>
                      <StatusIndicator label={statusLabel} tone={tone} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {formatVnd(item.currentTotalVnd)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {formatVnd(item.paidVnd)}
                    </TableCell>
                    <TableCell className="text-right font-medium text-foreground tabular-nums">
                      {formatVnd(item.outstandingVnd)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

