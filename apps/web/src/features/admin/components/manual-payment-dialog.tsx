import * as React from 'react';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import {
  EvidenceUploadField,
  type EvidenceAttachmentValue,
} from '@/features/admin/components/evidence-upload-field';
import {
  getActorDisplayName,
  useAdminSampleStore,
} from '@/features/admin/data/admin-sample-store';
import type {
  InvoiceSampleItem,
  PaymentChannel,
} from '@/features/admin/data/sample-portal-data';
import {
  formatVnd,
  formatVndInWords,
  getCurrentDateTimeLocalValue,
} from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

interface ManualPaymentDialogProps {
  invoice: InvoiceSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  onRecorded?: (updatedInvoice: InvoiceSampleItem, message: string) => void;
}

export function ManualPaymentDialog({
  invoice,
  open,
  onOpenChange,
  role,
  onRecorded,
}: ManualPaymentDialogProps) {
  const { recordManualPayment } = useAdminSampleStore();

  const [channel, setChannel] = React.useState<PaymentChannel>('bank_manual');
  const [amountText, setAmountText] = React.useState('');
  const [receivedAt, setReceivedAt] = React.useState(getCurrentDateTimeLocalValue());
  const [externalReference, setExternalReference] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [evidence, setEvidence] = React.useState<EvidenceAttachmentValue | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !invoice) return;
    setChannel('bank_manual');
    setAmountText(String(invoice.outstandingVnd));
    setReceivedAt(getCurrentDateTimeLocalValue());
    setExternalReference('');
    setReason(`Thu tiền hóa đơn ${invoice.invoiceNumber} (${invoice.roomCode})`);
    setEvidence(null);
    setFormError(null);
  }, [open, invoice]);

  if (!invoice) {
    return null;
  }

  const parsedAmount = Number(amountText.replace(/[.,\s]/g, ''));
  const validAmount = Number.isSafeInteger(parsedAmount) && parsedAmount > 0;
  const amountWords = validAmount ? formatVndInWords(parsedAmount) : '';
  const isUnsafeOverflow =
    amountText.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    !Number.isSafeInteger(parsedAmount);
  const allocatedPreview = validAmount
    ? Math.min(parsedAmount, invoice.outstandingVnd)
    : 0;
  const remainingPreview = validAmount
    ? Math.max(0, invoice.outstandingVnd - allocatedPreview)
    : invoice.outstandingVnd;
  const excessPreview = validAmount
    ? Math.max(0, parsedAmount - invoice.outstandingVnd)
    : 0;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!validAmount) {
      setFormError('Vui lòng nhập số tiền thu nguyên dương hợp lệ trong phạm vi cho phép (VNĐ).');
      return;
    }

    if (!evidence?.evidenceCode) {
      setFormError('Bắt buộc đính kèm ảnh biên lai hoặc chứng từ giao dịch.');
      return;
    }

    const result = recordManualPayment({
      invoiceId: invoice.id,
      expectedVersion: invoice.version,
      channel,
      amountVnd: parsedAmount,
      receivedAt,
      reason,
      externalReference,
      evidenceCode: evidence.evidenceCode,
      evidenceFileName: evidence.fileName,
      evidencePreviewUrl: evidence.previewUrl,
      actorName: getActorDisplayName(role),
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    const updated = result.data;
    const summaryText =
      updated.outstandingVnd === 0
        ? `Đã thu đủ hóa đơn ${updated.invoiceNumber} (${updated.roomCode})${excessPreview > 0 ? `, phát sinh khoản thu thừa ${formatVnd(excessPreview)} chờ Admin xử lý` : ''}.`
        : `Đã thu ${formatVnd(parsedAmount)} cho ${updated.invoiceNumber} (${updated.roomCode}), còn nợ ${formatVnd(updated.outstandingVnd)}.`;

    onRecorded?.(updated, summaryText);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Ghi nhận thu tiền thủ công · {invoice.invoiceNumber}</DialogTitle>
        <DialogDescription>
          Khai báo khoản thu tiền mặt hoặc chuyển khoản thủ công kèm chứng từ đối soát (FR.02.4.1).
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-3 border-y border-border py-2.5 text-sm sm:grid-cols-3">
        <div>
          <div className="text-xs text-muted-foreground">Phòng · Cư dân</div>
          <div className="font-medium text-foreground">
            {invoice.roomCode} · {invoice.primaryPayer}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Còn nợ hiện tại</div>
          <div className="font-semibold text-[var(--status-overdue)] tabular-nums">
            {formatVnd(invoice.outstandingVnd)}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 sm:text-right">
          <div className="text-xs text-muted-foreground">Phiên bản (If-Match)</div>
          <div className="font-mono text-xs font-medium text-foreground">
            v{invoice.version}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup className="gap-3.5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mp-channel">Kênh thanh toán</FieldLabel>
                <NativeSelect
                  id="mp-channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as PaymentChannel)}
                >
                  <option value="bank_manual">Chuyển khoản thủ công</option>
                  <option value="cash">Tiền mặt</option>
                </NativeSelect>
              </Field>

              <Field>
                <FieldLabel htmlFor="mp-received-at">Ngày và giờ thực nhận</FieldLabel>
                <DateTimePicker
                  id="mp-received-at"
                  timeId="mp-received-at-time"
                  value={receivedAt}
                  onChange={setReceivedAt}
                />
              </Field>
            </div>

            <FieldSeparator>Số tiền & phân bổ gạch nợ</FieldSeparator>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field>
                <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
                  <FieldLabel htmlFor="mp-amount">
                    Số tiền thu (VNĐ){' '}
                    <span className="text-[var(--status-overdue)]" aria-hidden="true">
                      *
                    </span>
                  </FieldLabel>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setAmountText(String(invoice.outstandingVnd))}
                    className="text-primary"
                  >
                    Thu đủ {formatVnd(invoice.outstandingVnd)}
                  </Button>
                </div>
                <Input
                  id="mp-amount"
                  type="number"
                  min="1"
                  step="1000"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  className="tabular-nums"
                />
                {validAmount && (
                  <FieldDescription className="space-y-0.5 tabular-nums">
                    <span className="block font-medium text-foreground">
                      {formatVnd(parsedAmount)}
                    </span>
                    {amountWords && (
                      <span className="block text-muted-foreground">
                        Bằng chữ: {amountWords}
                      </span>
                    )}
                    <span className="block text-muted-foreground">
                      Phân bổ gốc: {formatVnd(allocatedPreview)} · Còn lại:{' '}
                      {formatVnd(remainingPreview)}
                    </span>
                  </FieldDescription>
                )}
                {isUnsafeOverflow && (
                  <FieldError>Số tiền vượt quá giới hạn xử lý an toàn.</FieldError>
                )}
              </Field>

              <Field>
                <div className="flex min-h-6 items-center">
                  <FieldLabel htmlFor="mp-ext-ref">
                    Mã tham chiếu / số phiếu (tùy chọn)
                  </FieldLabel>
                </div>
                <Input
                  id="mp-ext-ref"
                  placeholder={
                    channel === 'bank_manual'
                      ? 'Ví dụ: VCB_992104'
                      : 'Ví dụ: PT_204_00143'
                  }
                  value={externalReference}
                  onChange={(e) => setExternalReference(e.target.value)}
                />
                {validAmount && excessPreview > 0 && (
                  <FieldDescription className="font-medium text-[var(--status-attention)]">
                    Dư {formatVnd(excessPreview)}: đưa vào hàng chờ ngoại lệ để Admin xử lý thủ công.
                  </FieldDescription>
                )}
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="mp-reason">
                Lý do / ghi chú giao dịch{' '}
                <span className="text-[var(--status-overdue)]" aria-hidden="true">
                  *
                </span>
              </FieldLabel>
              <Textarea
                id="mp-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-h-14"
              />
            </Field>

            <EvidenceUploadField
              id="mp-evidence-file"
              label="Chứng từ biên lai / ảnh chụp chuyển khoản"
              required
              value={evidence}
              sampleCodePrefix={channel === 'cash' ? 'PT' : 'CK'}
              sampleTitle={`Chứng từ thu ${invoice.invoiceNumber}`}
              hint="Chứng từ hợp lệ giúp ghi sổ thu đúng một lần và giữ vết đối soát cho Admin/Cư dân."
              onChange={setEvidence}
            />
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter className="border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button type="submit">Xác nhận thu tiền</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
