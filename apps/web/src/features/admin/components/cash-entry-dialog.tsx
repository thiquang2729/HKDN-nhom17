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
import { createCashLedgerEntryApi } from '@/features/admin/lib/cash-ledger-api';
import {
  formatVnd,
  formatVndInWords,
  getCurrentDateTimeLocalValue,
} from '@/features/admin/lib/format';

interface CashEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  liveMode?: boolean | undefined;
  onSaved?: (message: string) => void;
  onSavedLive?: (message: string) => void;
}

const INCOME_CATEGORIES = [
  'Thu khác ngoài hóa đơn',
  'Thu tiền cọc / giữ chỗ',
  'Hoàn ứng / thu bồi hoàn',
] as const;

const EXPENSE_CATEGORIES = [
  'Chi điện / nước tòa nhà',
  'Chi sửa chữa & bảo trì',
  'Chi vận hành & vệ sinh',
  'Chi hoàn cọc / điều chỉnh',
] as const;

export function CashEntryDialog({
  open,
  onOpenChange,
  liveMode = false,
  onSaved,
  onSavedLive,
}: CashEntryDialogProps) {
  const { recordCashEntry } = useAdminSampleStore();

  const [direction, setDirection] = React.useState<'income' | 'expense'>('expense');
  const [category, setCategory] = React.useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountText, setAmountText] = React.useState('');
  const [occurredAt, setOccurredAt] = React.useState(getCurrentDateTimeLocalValue());
  const [note, setNote] = React.useState('');
  const [evidence, setEvidence] = React.useState<EvidenceAttachmentValue | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const idempotencyKeyRef = React.useRef<string>('');

  React.useEffect(() => {
    if (!open) return;
    setDirection('expense');
    setCategory(EXPENSE_CATEGORIES[0]);
    setAmountText('');
    setOccurredAt(getCurrentDateTimeLocalValue());
    setNote('');
    setEvidence(null);
    setFormError(null);
    setSubmitting(false);
    idempotencyKeyRef.current = `cash_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }, [open]);

  const handleDirectionChange = (nextDirection: 'income' | 'expense') => {
    setDirection(nextDirection);
    setCategory(
      nextDirection === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
    );
  };

  const amountNumber = Number(amountText.replace(/[.,\s]/g, ''));
  const hasValidAmount = Number.isSafeInteger(amountNumber) && amountNumber > 0;
  const amountWords = hasValidAmount ? formatVndInWords(amountNumber) : '';
  const isUnsafeOverflow =
    amountText.trim() !== '' &&
    Number.isFinite(amountNumber) &&
    amountNumber > 0 &&
    !Number.isSafeInteger(amountNumber);
  const categoryOptions =
    direction === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!hasValidAmount) {
      setFormError('Vui lòng nhập số tiền nguyên dương hợp lệ trong phạm vi cho phép (VNĐ).');
      return;
    }

    const trimmedNote = note.trim();
    if (trimmedNote.length < 3) {
      setFormError('Vui lòng nhập nội dung / lý do chi tiết (tối thiểu 3 ký tự).');
      return;
    }

    if (liveMode) {
      setSubmitting(true);
      try {
        const parsedDate = occurredAt ? new Date(occurredAt) : new Date();
        const isoOccurredAt = Number.isNaN(parsedDate.getTime())
          ? new Date().toISOString()
          : parsedDate.toISOString();
        const fallbackCode = `${direction === 'income' ? 'PT_QUY' : 'PC_QUY'}_${String(Date.now()).slice(-6)}`;
        const isAllowedDataUrl =
          evidence?.previewUrl &&
          /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(evidence.previewUrl);

        await createCashLedgerEntryApi(
          {
            direction,
            category,
            description: trimmedNote.slice(0, 255),
            detail: category,
            amountVnd: amountNumber,
            occurredAt: isoOccurredAt,
            channelLabel: direction === 'income' ? 'Thu ngoài hóa đơn' : 'Chi vận hành',
            evidenceCode: evidence?.evidenceCode?.trim() || fallbackCode,
            ...(evidence?.fileName ? { evidenceFileName: evidence.fileName } : {}),
            ...(isAllowedDataUrl ? { evidenceDataUrl: evidence.previewUrl } : {}),
          },
          idempotencyKeyRef.current,
        );

        onSavedLive?.(
          `Đã ghi nhận bút toán ${direction === 'income' ? 'thu' : 'chi'} ${formatVnd(amountNumber)} vào sổ quỹ.`,
        );
        onOpenChange(false);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Không thể ghi nhận bút toán sổ quỹ.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const result = recordCashEntry({
      direction,
      category,
      amountVnd: amountNumber,
      occurredAt,
      note: trimmedNote,
      evidenceCode: evidence?.evidenceCode,
      evidenceFileName: evidence?.fileName,
      evidencePreviewUrl: evidence?.previewUrl,
      actorName: getActorDisplayName('admin'),
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onSaved?.(
      `Đã ghi nhận bút toán ${direction === 'income' ? 'thu' : 'chi'} ${formatVnd(result.data.amountVnd)} vào sổ quỹ.`,
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Ghi nhận bút toán thu / chi sổ quỹ</DialogTitle>
        <DialogDescription>
          Áp dụng riêng cho Admin (append-only); không dùng để gạch nợ hóa đơn.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup className="gap-3.5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ce-direction">Loại giao dịch</FieldLabel>
                <NativeSelect
                  id="ce-direction"
                  value={direction}
                  onChange={(e) =>
                    handleDirectionChange(e.target.value as 'income' | 'expense')
                  }
                >
                  <option value="expense">Chi trả vận hành</option>
                  <option value="income">Thu ngoài hóa đơn</option>
                </NativeSelect>
              </Field>

              <Field>
                <FieldLabel htmlFor="ce-category">Danh mục</FieldLabel>
                <NativeSelect
                  id="ce-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {categoryOptions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ce-amount">
                  Số tiền (VNĐ){' '}
                  <span className="text-[var(--status-overdue)]" aria-hidden="true">
                    *
                  </span>
                </FieldLabel>
                <Input
                  id="ce-amount"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="1500000"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  className="tabular-nums"
                />
                {hasValidAmount && (
                  <FieldDescription className="space-y-0.5 tabular-nums">
                    <span className="block font-medium text-foreground">
                      {formatVnd(amountNumber)}
                    </span>
                    {amountWords && (
                      <span className="block text-muted-foreground">
                        Bằng chữ: {amountWords}
                      </span>
                    )}
                  </FieldDescription>
                )}
                {isUnsafeOverflow && (
                  <FieldError>Số tiền vượt quá giới hạn xử lý an toàn.</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="ce-occurred-at">Ngày và giờ phát sinh</FieldLabel>
                <DateTimePicker
                  id="ce-occurred-at"
                  timeId="ce-occurred-at-time"
                  value={occurredAt}
                  onChange={setOccurredAt}
                />
              </Field>
            </div>

            <FieldSeparator>Diễn giải & chứng từ</FieldSeparator>

            <Field>
              <FieldLabel htmlFor="ce-note">
                Nội dung / lý do chi tiết{' '}
                <span className="text-[var(--status-overdue)]" aria-hidden="true">
                  *
                </span>
              </FieldLabel>
              <Textarea
                id="ce-note"
                rows={2}
                placeholder="Thanh toán tiền rác sinh hoạt tháng 10/2026"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-16"
              />
            </Field>

            <EvidenceUploadField
              id="ce-evidence-file"
              label="Chứng từ đối soát (ảnh / PDF)"
              value={evidence}
              sampleCodePrefix={direction === 'income' ? 'PT_QUY' : 'PC_QUY'}
              sampleTitle={
                direction === 'income'
                  ? 'Chứng từ thu sổ quỹ HKDN'
                  : 'Chứng từ chi vận hành HKDN'
              }
              hint="Sau khi lưu, bút toán không thể sửa hoặc xóa trực tiếp; sai sót phải lập bút toán bù trừ."
              onChange={setEvidence}
            />
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter className="border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            isDisabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" isDisabled={submitting}>
            {submitting && <Spinner data-icon="inline-start" aria-hidden="true" />}
            Xác nhận ghi sổ quỹ
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
