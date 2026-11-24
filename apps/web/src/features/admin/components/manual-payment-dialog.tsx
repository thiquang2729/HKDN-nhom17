import * as React from 'react';
import {
  Banknote,
  Check,
  FileText,
  Landmark,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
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
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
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
import { recordManualPaymentApi } from '@/features/admin/lib/billing-api';
import {
  formatVnd,
  formatVndInWords,
  getCurrentDateTimeLocalValue,
} from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';
import { cn } from '@/lib/utils';

interface ManualPaymentDialogProps {
  invoice: InvoiceSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  liveMode?: boolean;
  onRecorded?: (updatedInvoice: InvoiceSampleItem, message: string) => void;
  onRecordedLive?: (message: string) => void;
}

const CHANNEL_OPTIONS: readonly {
  value: PaymentChannel;
  label: string;
  icon: typeof Landmark;
}[] = [
  {
    value: 'bank_manual',
    label: 'Chuyển khoản ngân hàng',
    icon: Landmark,
  },
  {
    value: 'cash',
    label: 'Tiền mặt tại quầy',
    icon: Banknote,
  },
];

function localDateTimeToIso(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

export function ManualPaymentDialog({
  invoice,
  open,
  onOpenChange,
  role,
  liveMode = false,
  onRecorded,
  onRecordedLive,
}: ManualPaymentDialogProps) {
  const { recordManualPayment } = useAdminSampleStore();

  const [channel, setChannel] = React.useState<PaymentChannel>('bank_manual');
  const [amountText, setAmountText] = React.useState('');
  const [receivedAt, setReceivedAt] = React.useState(getCurrentDateTimeLocalValue());
  const [externalReference, setExternalReference] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [evidence, setEvidence] = React.useState<EvidenceAttachmentValue | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const idempotencyKeyRef = React.useRef<string>('');

  React.useEffect(() => {
    if (!open || !invoice) return;
    setChannel('bank_manual');
    setAmountText(String(invoice.outstandingVnd));
    setReceivedAt(getCurrentDateTimeLocalValue());
    setExternalReference('');
    setReason(`Thu tiền hóa đơn ${invoice.invoiceNumber} (${invoice.roomCode})`);
    setEvidence(null);
    setFormError(null);
    setSaving(false);
    idempotencyKeyRef.current = `pay_${invoice.id.slice(0, 8)}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
  const isExactFullPayment = validAmount && parsedAmount === invoice.outstandingVnd;
  const allocatedPreview = validAmount
    ? Math.min(parsedAmount, invoice.outstandingVnd)
    : 0;
  const remainingPreview = validAmount
    ? Math.max(0, invoice.outstandingVnd - allocatedPreview)
    : invoice.outstandingVnd;
  const excessPreview = validAmount
    ? Math.max(0, parsedAmount - invoice.outstandingVnd)
    : 0;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!validAmount) {
      setFormError('Vui lòng nhập số tiền thu nguyên dương hợp lệ trong phạm vi cho phép (VNĐ).');
      return;
    }

    if (!reason.trim() || reason.trim().length < 3) {
      setFormError('Ghi chú giao dịch cần tối thiểu 3 ký tự.');
      return;
    }

    if (!evidence?.evidenceCode) {
      setFormError('Bắt buộc đính kèm ảnh biên lai hoặc chứng từ giao dịch.');
      return;
    }

    if (liveMode) {
      setSaving(true);
      try {
        const res = await recordManualPaymentApi(invoice.id, {
          idempotencyKey: idempotencyKeyRef.current,
          expectedVersion: invoice.version,
          channel,
          amountVnd: parsedAmount,
          receivedAt: localDateTimeToIso(receivedAt),
          reason: reason.trim(),
          externalReference: externalReference.trim() || undefined,
          evidenceCode: evidence.evidenceCode,
          evidenceFileName: evidence.fileName,
          evidenceDataUrl: evidence.previewUrl?.startsWith('data:image/')
            ? evidence.previewUrl
            : undefined,
        });
        const newOutstanding = res.invoice?.outstandingVnd ?? remainingPreview;
        const summaryText =
          newOutstanding === 0
            ? `Đã thu đủ hóa đơn ${invoice.invoiceNumber} (${invoice.roomCode})${excessPreview > 0 ? `, phát sinh khoản thu thừa ${formatVnd(excessPreview)} chờ Admin xử lý` : ''}.`
            : `Đã thu ${formatVnd(parsedAmount)} cho ${invoice.invoiceNumber} (${invoice.roomCode}), còn nợ ${formatVnd(newOutstanding)}.`;
        onRecordedLive?.(summaryText);
        onOpenChange(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Không thể ghi nhận thanh toán.');
      } finally {
        setSaving(false);
      }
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
      <DialogHeader className="pr-8">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Wallet aria-hidden="true" className="size-4.5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <DialogTitle className="text-base sm:text-lg">
              Ghi nhận thanh toán &amp; Gạch nợ thủ công
            </DialogTitle>
            <DialogDescription>
              Đối soát hóa đơn trực tiếp · Ghi nhận thực thu vào Sổ quỹ (FR.02.4.1)
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
          <span>
            Mã HĐ:{' '}
            <strong className="font-mono font-semibold text-primary">
              #{invoice.invoiceNumber}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Phòng:{' '}
            <strong className="font-medium text-foreground">
              {invoice.roomCode} ({invoice.primaryPayer})
            </strong>
          </span>
          <span className="font-mono text-xs text-muted-foreground">
            v{invoice.version}
          </span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1">
          <span className="text-xs text-muted-foreground">Số dư nợ:</span>
          <span className="text-sm font-semibold text-[var(--status-overdue)] tabular-nums">
            {formatVnd(invoice.outstandingVnd)}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel>1. Phương thức thanh toán</FieldLabel>
              <div
                role="group"
                aria-label="Chọn phương thức thanh toán"
                className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/60 p-1"
              >
                {CHANNEL_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const selected = channel === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setChannel(option.value)}
                      className={cn(
                        'inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'border border-border/80 bg-card text-foreground shadow-xs'
                          : 'border border-transparent text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </Field>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field>
                <div className="flex min-h-5 flex-wrap items-center justify-between gap-2">
                  <FieldLabel htmlFor="mp-amount">
                    2. Số tiền thực nhận (VNĐ){' '}
                    <span className="text-[var(--status-overdue)]" aria-hidden="true">
                      *
                    </span>
                  </FieldLabel>
                  {isExactFullPayment ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <Check aria-hidden="true" className="size-3.5" />
                      Thu đủ 100%
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAmountText(String(invoice.outstandingVnd))}
                      className="text-xs font-medium text-primary hover:underline focus-visible:underline focus-visible:outline-none"
                    >
                      Thu đủ {formatVnd(invoice.outstandingVnd)}
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Input
                    id="mp-amount"
                    type="number"
                    min="1"
                    step="1000"
                    placeholder="Nhập số tiền cần thu"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    className="h-10 pr-12 text-lg font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    required
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                    VNĐ
                  </span>
                </div>

                {validAmount && (
                  <FieldDescription className="space-y-0.5 tabular-nums">
                    <span className="block font-medium text-foreground">
                      {formatVnd(parsedAmount)}
                      {amountWords ? ` · ${amountWords}` : ''}
                    </span>
                    <span className="block text-muted-foreground">
                      Phân bổ gạch nợ: {formatVnd(allocatedPreview)} · Còn nợ:{' '}
                      {formatVnd(remainingPreview)}
                    </span>
                  </FieldDescription>
                )}
                {isUnsafeOverflow && (
                  <FieldError>Số tiền vượt quá giới hạn xử lý an toàn.</FieldError>
                )}
                {validAmount && excessPreview > 0 && (
                  <p className="text-xs font-medium text-[var(--status-attention)] tabular-nums">
                    Thu thừa {formatVnd(excessPreview)}: sẽ đưa vào hàng chờ ngoại lệ để Admin xử lý thủ công.
                  </p>
                )}
              </Field>

              <Field>
                <div className="flex min-h-5 items-center">
                  <FieldLabel htmlFor="mp-received-at">
                    3. Thời gian ghi nhận
                  </FieldLabel>
                </div>
                <DateTimePicker
                  id="mp-received-at"
                  timeId="mp-received-at-time"
                  value={receivedAt}
                  onChange={setReceivedAt}
                />
                <FieldDescription>
                  Mốc thời gian thực nhận tiền dùng để đối soát Sổ quỹ thu chi.
                </FieldDescription>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="mp-ext-ref">
                4. Mã tham chiếu giao dịch / Số UNC{' '}
                <span className="text-xs font-normal text-muted-foreground">(tùy chọn)</span>
              </FieldLabel>
              <div className="relative">
                <FileText
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="mp-ext-ref"
                  placeholder={
                    channel === 'bank_manual'
                      ? 'FT2630891823901 (Vietcombank)'
                      : 'PT_302_00143 (Phiếu thu tiền mặt)'
                  }
                  value={externalReference}
                  onChange={(e) => setExternalReference(e.target.value)}
                  className="pl-9"
                />
              </div>
            </Field>

            <EvidenceUploadField
              id="mp-evidence-file"
              variant="preview-card"
              accept="image/png,image/jpeg,image/webp"
              label={
                channel === 'bank_manual'
                  ? '5. Chứng từ / Biên lai chuyển khoản'
                  : '5. Chứng từ / Ảnh phiếu thu tiền mặt'
              }
              required
              value={evidence}
              sampleCodePrefix={channel === 'cash' ? 'PT' : 'CK'}
              sampleTitle={`Biên lai thu ${invoice.invoiceNumber}`}
              onChange={setEvidence}
            />

            <Field>
              <FieldLabel htmlFor="mp-reason">
                6. Ghi chú nội bộ{' '}
                <span className="text-[var(--status-overdue)]" aria-hidden="true">
                  *
                </span>
              </FieldLabel>
              <Textarea
                id="mp-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ghi rõ cách nhận tiền và kết quả đối soát."
                className="min-h-14"
                required
              />
            </Field>
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter className="border-t border-border pt-4 sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
            <span>Tự động phân bổ gạch nợ hóa đơn &amp; ghi vào Sổ quỹ thu chi</span>
          </span>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              isDisabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Hủy bỏ
            </Button>
            <Button type="submit" isDisabled={saving}>
              {saving ? (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              ) : (
                <ShieldCheck data-icon="inline-start" aria-hidden="true" />
              )}
              Xác nhận gạch nợ &amp; Ghi nhận thu
            </Button>
          </div>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
