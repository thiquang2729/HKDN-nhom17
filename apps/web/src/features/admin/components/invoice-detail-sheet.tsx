import * as React from 'react';
import { Ban, Camera, Download, HandCoins } from 'lucide-react';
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
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import {
  getActorDisplayName,
  useAdminSampleStore,
} from '@/features/admin/data/admin-sample-store';
import type { InvoiceSampleItem } from '@/features/admin/data/sample-portal-data';
import {
  fetchInvoicePdfPayloadApi,
  resolvePaymentExcessApi,
  voidInvoiceApi,
} from '@/features/admin/lib/billing-api';
import { formatNumber, formatVnd } from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

interface InvoiceDetailSheetProps {
  invoice: InvoiceSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  liveMode?: boolean;
  onRequestPayment: (invoice: InvoiceSampleItem) => void;
  onInvoiceUpdated?: (message?: string) => void;
}

const STATUS_META: Record<
  InvoiceSampleItem['status'],
  { label: string; tone: StatusTone }
> = {
  paid: { label: 'Đã thanh toán', tone: 'occupied' },
  partially_paid: { label: 'Thanh toán một phần', tone: 'expiring' },
  issued: { label: 'Chờ thu tiền', tone: 'neutral' },
  overdue: { label: 'Quá hạn', tone: 'overdue' },
  void: { label: 'Đã hủy (Void)', tone: 'neutral' },
};

export function InvoiceDetailSheet({
  invoice,
  open,
  onOpenChange,
  role,
  liveMode = false,
  onRequestPayment,
  onInvoiceUpdated,
}: InvoiceDetailSheetProps) {
  const { resolvePaymentExcess } = useAdminSampleStore();
  const [expandedEvidenceLineId, setExpandedEvidenceLineId] = React.useState<
    string | null
  >(null);
  const [resolutionNotes, setResolutionNotes] = React.useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);
  const [excessError, setExcessError] = React.useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = React.useState(false);

  const [voidingOpen, setVoidingOpen] = React.useState(false);
  const [voidReason, setVoidReason] = React.useState('');
  const [voiding, setVoiding] = React.useState(false);
  const [voidError, setVoidError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setExpandedEvidenceLineId(null);
      setExcessError(null);
      setVoidingOpen(false);
      setVoidReason('');
      setVoidError(null);
    }
  }, [open, invoice?.id]);

  if (!invoice) {
    return null;
  }

  const statusMeta = STATUS_META[invoice.status];
  const canVoid =
    liveMode &&
    invoice.status !== 'void' &&
    invoice.paidVnd === 0 &&
    invoice.payments.length === 0;

  const handleResolveExcess = async (paymentId: string) => {
    setExcessError(null);
    const note = (resolutionNotes[paymentId] ?? '').trim();
    if (note.length < 3) {
      setExcessError('Vui lòng nhập ghi chú xử lý tiền thừa (tối thiểu 3 ký tự).');
      return;
    }

    if (liveMode) {
      setResolvingId(paymentId);
      try {
        await resolvePaymentExcessApi(paymentId, note);
        onInvoiceUpdated?.('Đã xác nhận xử lý khoản tiền thừa.');
      } catch (err) {
        setExcessError(err instanceof Error ? err.message : 'Không thể xử lý tiền thừa.');
      } finally {
        setResolvingId(null);
      }
      return;
    }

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

  const handleDownloadPdf = async () => {
    if (!liveMode) {
      toast.add({
        type: 'info',
        title: 'Chế độ dữ liệu mẫu',
        description: `Đăng nhập hệ thống để xuất hóa đơn ${invoice.invoiceNumber} từ API.`,
      });
      return;
    }
    setDownloadingPdf(true);
    try {
      const payload = await fetchInvoicePdfPayloadApi(invoice.id);
      const win = window.open('', '_blank', 'noopener,noreferrer');
      if (win) {
        const linesHtml = payload.invoice.lines
          .map(
            (l) =>
              `<tr><td style="padding:6px;border-bottom:1px solid #ddd">${l.description}</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right">${l.quantity} ${l.unitLabel}</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right">${formatVnd(l.unitPriceVnd)}</td><td style="padding:6px;border-bottom:1px solid #ddd;text-align:right"><strong>${formatVnd(l.amountVnd)}</strong></td></tr>`,
          )
          .join('');
        win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${payload.invoice.invoiceNumber}</title></head><body style="font-family:sans-serif;max-width:720px;margin:24px auto;color:#111"><h2>${payload.organizationName}</h2><p style="color:#555;margin-top:-8px">${payload.organizationAddress}</p><hr/><h3>HÓA ĐƠN THU PHÍ · ${payload.invoice.invoiceNumber}</h3><p>Phòng: <strong>${payload.invoice.roomCode}</strong> · Cư dân: <strong>${payload.invoice.primaryPayer}</strong> · Hạn thu: <strong>${payload.invoice.dueOn}</strong></p><table style="width:100%;border-collapse:collapse;margin-top:12px"><thead><tr style="background:#f5f5f5"><th style="padding:6px;text-align:left">Khoản mục</th><th style="padding:6px;text-align:right">SL</th><th style="padding:6px;text-align:right">Đơn giá</th><th style="padding:6px;text-align:right">Thành tiền</th></tr></thead><tbody>${linesHtml}</tbody></table><p style="text-align:right;font-size:16px;margin-top:16px"><strong>Tổng nghĩa vụ kỳ mới: ${formatVnd(payload.invoice.currentTotalVnd)}</strong></p><p style="text-align:right;color:#555">Đã thu: ${formatVnd(payload.invoice.paidVnd)} · Còn nợ: <strong>${formatVnd(payload.invoice.outstandingVnd)}</strong></p><script>window.print()</script></body></html>`);
        win.document.close();
      } else {
        toast.add({
          type: 'success',
          title: 'Đã tải dữ liệu bản in',
          description: `Hóa đơn ${payload.invoice.invoiceNumber} sẵn sàng in.`,
        });
      }
    } catch (err) {
      toast.add({
        type: 'error',
        title: 'Không tải được bản in hóa đơn',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleConfirmVoid = async () => {
    setVoidError(null);
    if (voidReason.trim().length < 3) {
      setVoidError('Vui lòng nhập lý do hủy hóa đơn (tối thiểu 3 ký tự).');
      return;
    }
    setVoiding(true);
    try {
      await voidInvoiceApi(invoice.id, voidReason.trim(), invoice.version);
      setVoidingOpen(false);
      setVoidReason('');
      onInvoiceUpdated?.(`Đã hủy hóa đơn ${invoice.invoiceNumber} và mở khóa chỉ số liên quan.`);
      onOpenChange(false);
    } catch (err) {
      setVoidError(err instanceof Error ? err.message : 'Không thể hủy hóa đơn.');
    } finally {
      setVoiding(false);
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
              Bảng kê chi tiết &amp; ảnh đồng hồ đối chứng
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
              Lịch sử thu tiền &amp; đối soát ({invoice.payments.length})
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
                              isDisabled={resolvingId === payment.id}
                              onClick={() => void handleResolveExcess(payment.id)}
                            >
                              {resolvingId === payment.id && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                              )}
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

          {canVoid && voidingOpen && (
            <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <Field>
                <FieldLabel htmlFor="void-invoice-reason">
                  Lý do hủy hóa đơn (trạng thái cuối, không thể mở lại)
                </FieldLabel>
                <Input
                  id="void-invoice-reason"
                  placeholder="Ví dụ: Chốt nhầm chỉ số nước cần nhập lại"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                />
              </Field>
              {voidError && <FieldError>{voidError}</FieldError>}
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isDisabled={voiding}
                  onClick={() => {
                    setVoidingOpen(false);
                    setVoidError(null);
                  }}
                >
                  Đóng
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  isDisabled={voiding}
                  onClick={() => void handleConfirmVoid()}
                >
                  {voiding && <Spinner data-icon="inline-start" aria-hidden="true" />}
                  Xác nhận hủy hóa đơn
                </Button>
              </div>
            </div>
          )}
        </div>

        <SheetFooter className="border-t border-border bg-card px-4 py-3 sm:flex-row sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              isDisabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
            >
              {downloadingPdf ? (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              ) : (
                <Download data-icon="inline-start" aria-hidden="true" />
              )}
              In / Tải PDF
            </Button>
            {canVoid && !voidingOpen && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setVoidingOpen(true)}
              >
                <Ban data-icon="inline-start" aria-hidden="true" />
                Hủy hóa đơn
              </Button>
            )}
          </div>
          {invoice.status !== 'void' && invoice.outstandingVnd > 0 && (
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
