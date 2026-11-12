import * as React from 'react';
import { Eye, HandCoins, MoreHorizontal } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { InlineActionFeedback } from '@/features/admin/components/inline-action-feedback';
import { InvoiceDetailSheet } from '@/features/admin/components/invoice-detail-sheet';
import { ManualPaymentDialog } from '@/features/admin/components/manual-payment-dialog';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import { FACILITY_SUMMARY } from '@/features/admin/data/sample-portal-data';
import { formatVnd } from '@/features/admin/lib/format';

export function DebtsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const { invoices, totalOutstandingVnd } = useAdminSampleStore();

  const [detailInvoiceId, setDetailInvoiceId] = React.useState<string | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

  const debtItems = React.useMemo(
    () => invoices.filter((invoice) => invoice.outstandingVnd > 0),
    [invoices],
  );
  const overdueItems = React.useMemo(
    () => debtItems.filter((invoice) => invoice.status === 'overdue'),
    [debtItems],
  );

  const detailInvoice = React.useMemo(
    () => invoices.find((item) => item.id === detailInvoiceId) ?? null,
    [invoices, detailInvoiceId],
  );
  const paymentInvoice = React.useMemo(
    () => invoices.find((item) => item.id === paymentInvoiceId) ?? null,
    [invoices, paymentInvoiceId],
  );

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedDebtItems,
    setPage,
  } = usePagination(debtItems, 6);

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

      <InlineActionFeedback
        message={feedbackMessage}
        onDismiss={() => setFeedbackMessage(null)}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Hóa đơn còn nợ</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {debtItems.length} hóa đơn
            </CardTitle>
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
                {formatVnd(totalOutstandingVnd)}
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
        <CardContent className="pt-0">
          {debtItems.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Không còn hóa đơn nào có công nợ tồn đọng.
            </div>
          ) : (
            <>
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
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedDebtItems.map((item) => {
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
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setDetailInvoiceId(item.id)}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {item.invoiceNumber}
                          </button>
                        </TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {item.roomCode}
                        </TableCell>
                        <TableCell>{item.primaryPayer}</TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {item.dueOn}
                        </TableCell>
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
                        <TableCell className="text-right">
                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Thao tác công nợ ${item.invoiceNumber}`}
                            >
                              <MoreHorizontal />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>
                                  {item.invoiceNumber} · {item.roomCode}
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                  textValue="Xem hóa đơn gốc"
                                  onAction={() => setDetailInvoiceId(item.id)}
                                >
                                  <Eye />
                                  Xem hóa đơn gốc
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  textValue="Ghi nhận thu tiền"
                                  onAction={() => setPaymentInvoiceId(item.id)}
                                >
                                  <HandCoins />
                                  Ghi nhận thu tiền
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                endIndex={endIndex}
                itemLabel="công nợ"
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <InvoiceDetailSheet
        invoice={detailInvoice}
        open={detailInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setDetailInvoiceId(null);
        }}
        role={role}
        onRequestPayment={(inv) => setPaymentInvoiceId(inv.id)}
      />

      <ManualPaymentDialog
        invoice={paymentInvoice}
        open={paymentInvoice !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentInvoiceId(null);
        }}
        role={role}
        onRecorded={(_updated, msg) => setFeedbackMessage(msg)}
      />
    </div>
  );
}
