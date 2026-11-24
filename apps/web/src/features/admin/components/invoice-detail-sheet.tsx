import * as React from 'react';
import { Camera, Download, HandCoins } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import {
  getActorDisplayName,
  useAdminSampleStore,
} from '@/features/admin/data/admin-sample-store';
import type { InvoiceSampleItem } from '@/features/admin/data/sample-portal-data';
import { formatNumber, formatVnd } from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

interface InvoiceDetailSheetProps {
  invoice: InvoiceSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  onRequestPayment: (invoice: InvoiceSampleItem) => void;
}

const STATUS_META: Record<
  InvoiceSampleItem['status'],
  { label: string; tone: StatusTone }
> = {
  paid: { label: 'Đã thanh toán', tone: 'occupied' },
  partially_paid: { label: 'Thanh toán một phần', tone: 'expiring' },
  issued: { label: 'Chờ thu tiền', tone: 'neutral' },
  overdue: { label: 'Quá hạn', tone: 'overdue' },
};

export function InvoiceDetailSheet({
  invoice,
  open,
  onOpenChange,
  role,
  onRequestPayment,
}: InvoiceDetailSheetProps) {
  const { resolvePaymentExcess } = useAdminSampleStore();
  const [expandedEvidenceLineId, setExpandedEvidenceLineId] = React.useState<
    string | null
  >(null);
  const [pdfNotice, setPdfNotice] = React.useState<string | null>(null);
  React.useEffect(() => { if (!pdfNotice) return; const timer = window.setTimeout(() => setPdfNotice(null), 3000); return () => window.clearTimeout(timer); }, [pdfNotice]);
  const [resolutionNotes, setResolutionNotes] = React.useState<Record<string, string>>({});
  const [excessError, setExcessError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setExpandedEvidenceLineId(null);
      setPdfNotice(null);
      setExcessError(null);
    }
  }, [open, invoice?.id]);

  if (!invoice) {
    return null;
  }

  const statusMeta = STATUS_META[invoice.status];

  const handleResolveExcess = (paymentId: string) => {
    setExcessError(null);
    const note = resolutionNotes[paymentId] ?? '';
    const result = resolvePaymentExcess({
      invoiceId: invoice.id,
      paymentId,
      resolutionNote: note,
      actorName: getActorDisplayName(role),
    });
    if (!result.ok) {
      setExcessError(result.error);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto bg-card sm:max-w-2xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <SheetTitle className="font-mono text-base">
              {invoice.invoiceNumber}
            </SheetTitle>
            <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
          </div>
          <SheetDescription>
            Phòng {invoice.roomCode} · {invoice.contractCode} · Cư dân:{' '}
            {invoice.primaryPayer} · Phát hành {invoice.issuedAt} · Phiên bản v
            {invoice.version}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">
              Bảng kê chi tiết & ảnh đồng hồ đối chứng (B08)
            </h3>
            <Table aria-label="Bảng kê các dòng hóa đơn">
              <TableHeader>
                <TableRow>
                  <TableHead>Khoản mục</TableHead>
                  <TableHead className="text-right">SL</TableHead>
                  <TableHead className="text-right">Đơn giá</TableHead>
                  <TableHead className="text-right">Thành tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.lines.map((line) => {
                  const evidence = line.meterEvidence;
                  const isExpanded = expandedEvidenceLineId === line.id;
                  return (
                    <React.Fragment key={line.id}>
                      <TableRow>
                        <TableCell>
                          <div className="font-medium text-foreground">
                            {line.description}
                          </div>
                          {evidence && (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                              <span>
                                Chỉ số: {formatNumber(evidence.previousValue)} →{' '}
                                {formatNumber(evidence.currentValue)} ({evidence.readAt})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedEvidenceLineId(isExpanded ? null : line.id)
                                }
                                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                              >
                                <Camera aria-hidden="true" className="size-3" />
                                {isExpanded ? 'Ẩn ảnh đồng hồ' : evidence.evidenceCode}
                              </button>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {formatNumber(line.quantity)} {line.unitLabel}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {formatVnd(line.unitPriceVnd)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-foreground tabular-nums">
                          {formatVnd(line.amountVnd)}
                        </TableCell>
                      </TableRow>
                      {evidence && isExpanded && (
                        <TableRow>
                          <TableCell colSpan={4} className="bg-muted/40 p-3">
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              {evidence.evidencePreviewUrl ? (
                                <img
                                  src={evidence.evidencePreviewUrl}
                                  alt={`Ảnh đồng hồ ${evidence.evidenceCode}`}
                                  className="h-24 w-40 rounded border border-border object-cover"
                                />
                              ) : (
                                <div className="flex h-20 w-36 items-center justify-center rounded border border-border bg-card font-mono text-muted-foreground">
                                  {evidence.evidenceCode}
                                </div>
                              )}
                              <div className="space-y-1 text-muted-foreground">
                                <div className="font-medium text-foreground">
                                  Mã ảnh: {evidence.evidenceCode}
                                </div>
                                <div>
                                  Sản lượng: {formatNumber(evidence.consumption)}{' '}
                                  {evidence.unit} · Thời gian ghi: {evidence.readAt}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Tổng nghĩa vụ kỳ mới</span>
              <span className="font-semibold text-foreground tabular-nums">
                {formatVnd(invoice.currentTotalVnd)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Nợ cũ tham chiếu (thuộc hóa đơn gốc)
              </span>
              <span className="text-muted-foreground tabular-nums">
                {invoice.priorDebtDisplayVnd > 0
                  ? formatVnd(invoice.priorDebtDisplayVnd)
                  : '0 đ'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Đã thu phân bổ</span>
              <span className="font-medium text-[var(--status-occupied)] tabular-nums">
                {formatVnd(invoice.paidVnd)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2">
              <span className="font-medium text-foreground">Còn nợ hóa đơn này</span>
              <span className="text-base font-semibold text-foreground tabular-nums">
                {formatVnd(invoice.outstandingVnd)}
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">
              Lịch sử thu tiền & đối soát ({invoice.payments.length})
            </h3>
            {invoice.payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Chưa có giao dịch thu tiền nào được ghi nhận cho hóa đơn này.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border">
                {invoice.payments.map((payment) => (
                  <div key={payment.id} className="space-y-2 p-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-foreground">
                          {payment.channel === 'cash'
                            ? 'Tiền mặt'
                            : 'Chuyển khoản thủ công'}{' '}
                          · {formatVnd(payment.amountVnd)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {payment.receivedAt} · {payment.actorName} · Chứng từ:{' '}
                          <span className="font-mono">{payment.evidenceCode}</span>
                          {payment.externalReference
                            ? ` · Tham chiếu: ${payment.externalReference}`
                            : ''}
                        </div>
                      </div>
                      <div className="text-right text-xs text-muted-foreground tabular-nums">
                        Phân bổ: {formatVnd(payment.allocatedVnd)}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{payment.reason}</p>

                    {payment.evidencePreviewUrl && (
                      <img
                        src={payment.evidencePreviewUrl}
                        alt={`Chứng từ ${payment.evidenceCode}`}
                        className="h-20 w-36 rounded border border-border object-cover"
                      />
                    )}

                    {payment.excessVnd > 0 && (
                      <div className="space-y-2 border-t border-border pt-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusIndicator
                            label={
                              payment.excessResolved
                                ? `Đã xử lý tiền thừa (${formatVnd(payment.excessVnd)})`
                                : `Chờ Admin xử lý tiền thừa (${formatVnd(payment.excessVnd)})`
                            }
                            tone={payment.excessResolved ? 'occupied' : 'expiring'}
                          />
                        </div>
                        {payment.excessResolutionNote && (
                          <p className="text-muted-foreground">
                            Ghi chú xử lý: {payment.excessResolutionNote}
                          </p>
                        )}
                        {!payment.excessResolved && role === 'admin' && (
                          <Field orientation="horizontal" className="gap-2">
                            <FieldLabel htmlFor={`excess-${payment.id}`} className="sr-only">
                              Ghi chú xử lý tiền thừa
                            </FieldLabel>
                            <Input
                              id={`excess-${payment.id}`}
                              aria-label="Ghi chú xử lý tiền thừa"
                              placeholder="Đã hoàn tiền mặt cho cư dân có ký nhận"
                              value={resolutionNotes[payment.id] ?? ''}
                              onChange={(e) =>
                                setResolutionNotes((prev) => ({
                                  ...prev,
                                  [payment.id]: e.target.value,
                                }))
                              }
                              className="h-8 flex-1 text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleResolveExcess(payment.id)}
                            >
                              Xác nhận xử lý thừa
                            </Button>
                          </Field>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {excessError && <FieldError>{excessError}</FieldError>}
          </div>

          {pdfNotice && (
            <p
              role="status"
              className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-foreground"
            >
              {pdfNotice}
            </p>
          )}
        </div>

        <SheetFooter className="border-t border-border bg-card px-4 py-3 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setPdfNotice(
                `Xuất PDF cho ${invoice.invoiceNumber} sẽ tải từ GET /api/v1/invoices/${invoice.id}/pdf khi kết nối backend.`,
              )
            }
          >
            <Download data-icon="inline-start" aria-hidden="true" />
            Tải hóa đơn PDF
          </Button>
          {invoice.outstandingVnd > 0 && (
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onRequestPayment(invoice);
              }}
            >
              <HandCoins data-icon="inline-start" aria-hidden="true" />
              Ghi nhận thu tiền
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

