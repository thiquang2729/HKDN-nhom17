import * as React from 'react';
import { Download, Eye, HandCoins, Layers, MoreHorizontal } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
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
import { ActiveDonutChart, type DonutSliceItem } from '@/features/admin/components/active-donut-chart';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { BillingReconciliationChart } from '@/features/admin/components/billing-reconciliation-chart';
import { InlineActionFeedback } from '@/features/admin/components/inline-action-feedback';
import { InvoiceBatchDialog } from '@/features/admin/components/invoice-batch-dialog';
import { InvoiceDetailSheet } from '@/features/admin/components/invoice-detail-sheet';
import { ManualPaymentDialog } from '@/features/admin/components/manual-payment-dialog';
import {
  formatMonthRangeLabel,
  MonthWindowNav,
  useMonthWindow,
} from '@/features/admin/components/month-window-nav';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import {
  FACILITY_SUMMARY,
  type InvoiceSampleItem,
} from '@/features/admin/data/sample-portal-data';
import { formatVnd } from '@/features/admin/lib/format';

const INVOICE_STATUS_META: Record<
  InvoiceSampleItem['status'],
  { label: string; tone: StatusTone }
> = {
  paid: { label: 'Đã thanh toán', tone: 'occupied' },
  partially_paid: { label: 'Thanh toán một phần', tone: 'expiring' },
  issued: { label: 'Chờ thu tiền', tone: 'neutral' },
  overdue: { label: 'Quá hạn', tone: 'overdue' },
};

const adminCollectionChartConfig = {
  collected: { label: 'Thực thu đã ghi nhận', color: 'var(--status-occupied)' },
  outstanding: { label: 'Còn phải thu', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

const managerInvoiceChartConfig = {
  paid: { label: 'Đã thanh toán', color: 'var(--status-occupied)' },
  partially_paid: { label: 'Thanh toán một phần', color: 'var(--status-attention)' },
  issued: { label: 'Chờ thu tiền', color: 'var(--chart-1)' },
  overdue: { label: 'Quá hạn', color: 'var(--status-overdue)' },
} satisfies ChartConfig;

export function InvoicesPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const { invoices, reconciliationSeries } = useAdminSampleStore();

  const [batchDialogOpen, setBatchDialogOpen] = React.useState(false);
  const [detailInvoiceId, setDetailInvoiceId] = React.useState<string | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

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
    pageItems: pagedInvoices,
    setPage,
  } = usePagination(invoices, 5);
  const {
    visibleData: selectedPeriodWindow,
    canPrev: canPrevPeriod,
    canNext: canNextPeriod,
    goPrev: goPrevPeriod,
    goNext: goNextPeriod,
  } = useMonthWindow(reconciliationSeries, 1);
  const {
    visibleData: visibleReconciliationSeries,
    canPrev: canPrevRecon,
    canNext: canNextRecon,
    goPrev: goPrevRecon,
    goNext: goNextRecon,
  } = useMonthWindow(reconciliationSeries, 6);
  const reconRangeLabel = formatMonthRangeLabel(visibleReconciliationSeries);
  const selectedPeriod = selectedPeriodWindow[0] ?? {
    month: 'T10/26',
    issuedVnd: FACILITY_SUMMARY.totalBilledVnd,
    collectedVnd: FACILITY_SUMMARY.totalCollectedVnd,
  };
  const selectedOutstandingVnd = Math.max(
    0,
    selectedPeriod.issuedVnd - selectedPeriod.collectedVnd,
  );
  const selectedRatePercent =
    selectedPeriod.issuedVnd > 0
      ? ((selectedPeriod.collectedVnd / selectedPeriod.issuedVnd) * 100).toFixed(1)
      : '0.0';

  const adminCollectionSlices: DonutSliceItem[] = [
    {
      key: 'collected',
      label: 'Thực thu đã ghi nhận',
      shortLabel: 'Đã thu',
      value: selectedPeriod.collectedVnd,
      fill: 'var(--color-collected)',
    },
    {
      key: 'outstanding',
      label: 'Còn phải thu',
      shortLabel: 'Còn nợ',
      value: selectedOutstandingVnd,
      fill: 'var(--color-outstanding)',
    },
  ];

  const managerStatusSlices: DonutSliceItem[] = [
    {
      key: 'paid',
      label: 'Đã thanh toán',
      shortLabel: 'Đã thu đủ',
      value: invoices.filter((i) => i.status === 'paid').length,
      fill: 'var(--color-paid)',
    },
    {
      key: 'partially_paid',
      label: 'Thanh toán một phần',
      shortLabel: 'Một phần',
      value: invoices.filter((i) => i.status === 'partially_paid').length,
      fill: 'var(--color-partially_paid)',
    },
    {
      key: 'issued',
      label: 'Chờ thu tiền',
      shortLabel: 'Chờ thu',
      value: invoices.filter((i) => i.status === 'issued').length,
      fill: 'var(--color-issued)',
    },
    {
      key: 'overdue',
      label: 'Quá hạn',
      shortLabel: 'Quá hạn',
      value: invoices.filter((i) => i.status === 'overdue').length,
      fill: 'var(--color-overdue)',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Hóa đơn & thu phí · {FACILITY_SUMMARY.periodLabel}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Kiểm tra dữ liệu để phát hành lô hóa đơn bất biến (B06) và ghi nhận thu tiền thủ công có chứng từ (B08).
          </p>
        </div>

        <Button type="button" size="sm" onClick={() => setBatchDialogOpen(true)}>
          <Layers data-icon="inline-start" aria-hidden="true" />
          Phát hành lô hóa đơn
        </Button>
      </div>

      <SampleDataNotice context="B06–B08 · Hóa đơn & thu phí" />

      <InlineActionFeedback
        message={feedbackMessage}
        onDismiss={() => setFeedbackMessage(null)}
      />

      {role === 'admin' ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="flex flex-col shadow-none xl:col-span-5">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Tiến độ thu ngân (Kỳ {selectedPeriod.month})
                </CardTitle>
                <MonthWindowNav
                  rangeLabel={`Kỳ ${selectedPeriod.month}`}
                  canPrev={canPrevPeriod}
                  canNext={canNextPeriod}
                  onPrev={goPrevPeriod}
                  onNext={goNextPeriod}
                />
              </div>
              <CardDescription className="tabular-nums">
                Tỷ lệ thực thu đạt {selectedRatePercent}% trên tổng phát hành.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-0">
              <ActiveDonutChart
                items={adminCollectionSlices}
                config={adminCollectionChartConfig}
                centerLabel="Tỷ lệ thu"
                formatValue={(val) => formatVnd(val)}
                formatCenterValue={(item, total) =>
                  total > 0 ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'
                }
              />
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                <span className="text-muted-foreground">Tổng lập hóa đơn</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatVnd(selectedPeriod.issuedVnd)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="flex flex-col shadow-none xl:col-span-7">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Đối soát Phát hành vs Thực thu
                </CardTitle>
                <MonthWindowNav
                  rangeLabel={reconRangeLabel}
                  canPrev={canPrevRecon}
                  canNext={canNextRecon}
                  onPrev={goPrevRecon}
                  onNext={goNextRecon}
                />
              </div>
              <CardDescription className="tabular-nums">
                Chu kỳ 6 tháng · tỷ lệ thu hồi 6 tháng cuối đạt {FACILITY_SUMMARY.averageSixMonthRecoveryPercent}%.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <BillingReconciliationChart
                data={visibleReconciliationSeries}
                showToolbar={false}
                heightClassName="h-[265px]"
              />
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="shadow-none">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base">
              Trạng thái xử lý hóa đơn vận hành ({FACILITY_SUMMARY.periodLabel})
            </CardTitle>
            <CardDescription>
              Theo <code>docs/ROLES.md</code>, vai trò manager xem số tiền từng hóa đơn để phát hành và thu tiền thủ công, không xem tổng doanh thu toàn cơ sở.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <ActiveDonutChart
              items={managerStatusSlices}
              config={managerInvoiceChartConfig}
              centerLabel="Hóa đơn"
              formatValue={(val) => `${val} hóa đơn`}
            />
          </CardContent>
        </Card>
      )}

      <Card className="shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">Danh sách hóa đơn theo phòng</CardTitle>
          <CardDescription>
            Nợ cũ chỉ hiển thị để tham khảo và vẫn được phân bổ thanh toán về đúng hóa đơn gốc. Mở menu thao tác ở cuối dòng để xem chi tiết hoặc thu tiền.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <Table aria-label="Bảng danh sách hóa đơn kỳ hiện tại">
            <TableHeader>
              <TableRow>
                <TableHead>Số hóa đơn</TableHead>
                <TableHead>Phòng</TableHead>
                <TableHead>Người trả chính</TableHead>
                <TableHead className="text-right">Nghĩa vụ kỳ mới</TableHead>
                <TableHead className="text-right">Nợ cũ tham chiếu</TableHead>
                <TableHead className="text-right">Đã thu</TableHead>
                <TableHead className="text-right">Còn nợ</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedInvoices.map((invoice) => {
                const statusMeta = INVOICE_STATUS_META[invoice.status];
                const hasPendingExcess = invoice.payments.some(
                  (p) => p.excessVnd > 0 && !p.excessResolved,
                );
                return (
                  <TableRow key={invoice.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setDetailInvoiceId(invoice.id)}
                        className="font-mono text-xs font-medium text-primary hover:underline"
                      >
                        {invoice.invoiceNumber}
                      </button>
                      <div className="text-xs text-muted-foreground">
                        {invoice.periodLabel}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium tabular-nums">
                      {invoice.roomCode}
                    </TableCell>
                    <TableCell>{invoice.primaryPayer}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatVnd(invoice.currentTotalVnd)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {invoice.priorDebtDisplayVnd > 0
                        ? formatVnd(invoice.priorDebtDisplayVnd)
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {formatVnd(invoice.paidVnd)}
                    </TableCell>
                    <TableCell className="text-right font-medium text-foreground tabular-nums">
                      {formatVnd(invoice.outstandingVnd)}
                    </TableCell>
                    <TableCell>
                      <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                      {hasPendingExcess && (
                        <div className="mt-0.5 text-xs text-[var(--status-attention)]">
                          Có tiền thừa chờ xử lý
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {invoice.outstandingVnd > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setPaymentInvoiceId(invoice.id)}
                          >
                            <HandCoins data-icon="inline-start" aria-hidden="true" />
                            Thu tiền
                          </Button>
                        )}
                        <DropdownMenuTrigger>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Thao tác hóa đơn ${invoice.invoiceNumber}`}
                          >
                            <MoreHorizontal />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>
                                {invoice.invoiceNumber} · {invoice.roomCode}
                              </DropdownMenuLabel>
                              <DropdownMenuItem
                                textValue="Xem chi tiết bảng kê"
                                onAction={() => setDetailInvoiceId(invoice.id)}
                              >
                                <Eye />
                                Xem chi tiết & bảng kê
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                textValue="Ghi nhận thu tiền"
                                isDisabled={invoice.outstandingVnd <= 0}
                                onAction={() => setPaymentInvoiceId(invoice.id)}
                              >
                                <HandCoins />
                                {invoice.outstandingVnd > 0
                                  ? 'Ghi nhận thu tiền thủ công'
                                  : 'Đã thu đủ hóa đơn'}
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                textValue="Tải hóa đơn PDF"
                                onAction={() =>
                                  setFeedbackMessage(
                                    `Xuất PDF cho ${invoice.invoiceNumber} cần kết nối worker GET /api/v2/invoices/${invoice.id}/pdf.`,
                                  )
                                }
                              >
                                <Download />
                                Tải hóa đơn PDF
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenu>
                        </DropdownMenuTrigger>
                      </div>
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
            itemLabel="hóa đơn"
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <InvoiceBatchDialog
        open={batchDialogOpen}
        onOpenChange={setBatchDialogOpen}
        role={role}
        onIssued={(msg) => {
          setFeedbackMessage(msg);
          setPage(1);
        }}
      />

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
