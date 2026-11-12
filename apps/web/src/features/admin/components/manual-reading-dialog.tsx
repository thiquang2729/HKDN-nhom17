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
import {
  SAMPLE_BILLING_PERIODS,
  SAMPLE_ROOM_CONTRACTS,
  type ManualReadingSampleItem,
  type ReadingPurpose,
  type UtilityKind,
} from '@/features/admin/data/sample-portal-data';
import {
  displayDateTimeToInputValue,
  formatNumber,
  getCurrentDateTimeLocalValue,
} from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

export interface ManualReadingPreset {
  roomCode?: string;
  utility?: UtilityKind;
  billingPeriodId?: string;
}

interface ManualReadingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  editingReading?: ManualReadingSampleItem | null;
  preset?: ManualReadingPreset | null;
  onSaved?: (message: string) => void;
}

export function ManualReadingDialog({
  open,
  onOpenChange,
  role,
  editingReading = null,
  preset = null,
  onSaved,
}: ManualReadingDialogProps) {
  const {
    getLatestReadingSuggestion,
    recordManualReading,
    correctUnusedManualReading,
  } = useAdminSampleStore();

  const isEditMode = editingReading !== null;

  const [roomCode, setRoomCode] = React.useState('P.305');
  const [utility, setUtility] = React.useState<UtilityKind>('electricity');
  const [purpose, setPurpose] = React.useState<ReadingPurpose>('period_close');
  const [billingPeriodId, setBillingPeriodId] = React.useState(
    SAMPLE_BILLING_PERIODS[0]?.id ?? 'bp-2026-10',
  );
  const [contractCode, setContractCode] = React.useState('HD-2026-305');
  const [previousReadingId, setPreviousReadingId] = React.useState<string | undefined>(
    undefined,
  );
  const [previousValueText, setPreviousValueText] = React.useState('7910');
  const [currentValueText, setCurrentValueText] = React.useState('');
  const [readAt, setReadAt] = React.useState(getCurrentDateTimeLocalValue());
  const [evidence, setEvidence] = React.useState<EvidenceAttachmentValue | null>(null);
  const [auditNote, setAuditNote] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingReading) {
      setRoomCode(editingReading.roomCode);
      setUtility(editingReading.utility);
      setPurpose(editingReading.purpose);
      setBillingPeriodId(
        editingReading.billingPeriodId ?? SAMPLE_BILLING_PERIODS[0]?.id ?? 'bp-2026-10',
      );
      setContractCode(
        editingReading.contractCode ??
          SAMPLE_ROOM_CONTRACTS.find((c) => c.roomCode === editingReading.roomCode)
            ?.contractCode ??
          '',
      );
      setPreviousReadingId(editingReading.previousReadingId);
      setPreviousValueText(String(editingReading.previousValue));
      setCurrentValueText(String(editingReading.currentValue));
      setReadAt(displayDateTimeToInputValue(editingReading.readAt));
      setEvidence({
        evidenceCode: editingReading.evidenceCode,
        fileName: editingReading.evidenceFileName,
        previewUrl: editingReading.evidencePreviewUrl,
      });
      setAuditNote(editingReading.auditNote ?? '');
      return;
    }

    const nextRoom = preset?.roomCode ?? 'P.305';
    const nextUtility = preset?.utility ?? 'electricity';
    const nextPeriod =
      preset?.billingPeriodId ?? SAMPLE_BILLING_PERIODS[0]?.id ?? 'bp-2026-10';
    const suggestion = getLatestReadingSuggestion(nextRoom, nextUtility);
    const matchedContract = SAMPLE_ROOM_CONTRACTS.find((c) => c.roomCode === nextRoom);

    setRoomCode(nextRoom);
    setUtility(nextUtility);
    setPurpose('period_close');
    setBillingPeriodId(nextPeriod);
    setContractCode(matchedContract?.contractCode ?? '');
    setPreviousReadingId(suggestion.previousReadingId);
    setPreviousValueText(String(suggestion.previousValue));
    setCurrentValueText('');
    setReadAt(getCurrentDateTimeLocalValue());
    setEvidence(null);
    setAuditNote('');
  }, [open, editingReading, preset, getLatestReadingSuggestion]);

  const handleRoomOrUtilityChange = (nextRoom: string, nextUtility: UtilityKind) => {
    setRoomCode(nextRoom);
    setUtility(nextUtility);
    const matchedContract = SAMPLE_ROOM_CONTRACTS.find((c) => c.roomCode === nextRoom);
    if (matchedContract) {
      setContractCode(matchedContract.contractCode);
    }
    const suggestion = getLatestReadingSuggestion(nextRoom, nextUtility);
    setPreviousReadingId(suggestion.previousReadingId);
    setPreviousValueText(String(suggestion.previousValue));
  };

  const prevNumber = Number(previousValueText);
  const currNumber = Number(currentValueText);
  const hasValidNumbers =
    previousValueText.trim() !== '' &&
    currentValueText.trim() !== '' &&
    Number.isFinite(prevNumber) &&
    Number.isFinite(currNumber);
  const previewConsumption = hasValidNumbers
    ? Math.round((currNumber - prevNumber) * 1000) / 1000
    : null;
  const isNegativeConsumption = previewConsumption !== null && previewConsumption < 0;
  const unitLabel = utility === 'electricity' ? 'kWh' : 'm³';

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!hasValidNumbers) {
      setFormError('Vui lòng nhập đầy đủ chỉ số cũ và chỉ số mới hợp lệ.');
      return;
    }

    if (!evidence?.evidenceCode) {
      setFormError('Bắt buộc tải lên hoặc chọn ảnh đồng hồ làm chứng từ đối soát.');
      return;
    }

    const actorName = getActorDisplayName(role);

    if (isEditMode && editingReading) {
      const result = correctUnusedManualReading(editingReading.id, {
        previousValue: prevNumber,
        currentValue: currNumber,
        readAt,
        evidenceCode: evidence.evidenceCode,
        evidenceFileName: evidence.fileName,
        evidencePreviewUrl: evidence.previewUrl,
        auditNote,
        actorName,
      });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      onSaved?.(
        `Đã cập nhật chỉ số ${editingReading.utility === 'electricity' ? 'điện' : 'nước'} phòng ${editingReading.roomCode} (${formatNumber(result.data.consumption)} ${result.data.unit}).`,
      );
      onOpenChange(false);
      return;
    }

    const result = recordManualReading({
      roomCode,
      utility,
      purpose,
      billingPeriodId: purpose === 'period_close' ? billingPeriodId : undefined,
      contractCode: purpose === 'move_out' ? contractCode : undefined,
      previousReadingId,
      previousValue: prevNumber,
      currentValue: currNumber,
      readAt,
      evidenceCode: evidence.evidenceCode,
      evidenceFileName: evidence.fileName,
      evidencePreviewUrl: evidence.previewUrl,
      actorName,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onSaved?.(
      `Đã lưu chỉ số ${result.data.utility === 'electricity' ? 'điện' : 'nước'} phòng ${result.data.roomCode} (${formatNumber(result.data.consumption)} ${result.data.unit}) kèm ảnh ${result.data.evidenceCode}.`,
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>
          {isEditMode
            ? `Điều chỉnh chỉ số · ${editingReading.roomCode}`
            : 'Nhập chỉ số điện / nước thủ công'}
        </DialogTitle>
        <DialogDescription>
          {isEditMode
            ? 'Chỉ số chưa phát hành hóa đơn được phép điều chỉnh kèm ghi chú lưu vết audit (FR.01.3.1).'
            : 'Nhập tay kèm ảnh chụp đồng hồ bắt buộc; không tự suy diễn 0 khi thiếu số.'}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup className="gap-3.5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mr-room">Phòng</FieldLabel>
                <NativeSelect
                  id="mr-room"
                  value={roomCode}
                  disabled={isEditMode}
                  onChange={(e) => handleRoomOrUtilityChange(e.target.value, utility)}
                >
                  {SAMPLE_ROOM_CONTRACTS.map((item) => (
                    <option key={item.roomCode} value={item.roomCode}>
                      {item.roomCode} · {item.primaryPayer}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              <Field>
                <FieldLabel htmlFor="mr-utility">Loại công tơ</FieldLabel>
                <NativeSelect
                  id="mr-utility"
                  value={utility}
                  disabled={isEditMode}
                  onChange={(e) =>
                    handleRoomOrUtilityChange(roomCode, e.target.value as UtilityKind)
                  }
                >
                  <option value="electricity">Điện (kWh)</option>
                  <option value="water">Nước (m³)</option>
                </NativeSelect>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mr-purpose">Mục đích chốt số</FieldLabel>
                <NativeSelect
                  id="mr-purpose"
                  value={purpose}
                  disabled={isEditMode}
                  onChange={(e) => setPurpose(e.target.value as ReadingPurpose)}
                >
                  <option value="period_close">Chốt kỳ tính phí</option>
                  <option value="move_out">Trả phòng / quyết toán</option>
                </NativeSelect>
              </Field>

              {purpose === 'period_close' ? (
                <Field>
                  <FieldLabel htmlFor="mr-period">Kỳ tính phí</FieldLabel>
                  <NativeSelect
                    id="mr-period"
                    value={billingPeriodId}
                    disabled={isEditMode}
                    onChange={(e) => setBillingPeriodId(e.target.value)}
                  >
                    {SAMPLE_BILLING_PERIODS.map((period) => (
                      <option key={period.id} value={period.id}>
                        {period.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor="mr-contract">Hợp đồng trả phòng</FieldLabel>
                  <NativeSelect
                    id="mr-contract"
                    value={contractCode}
                    disabled={isEditMode}
                    onChange={(e) => setContractCode(e.target.value)}
                  >
                    {SAMPLE_ROOM_CONTRACTS.map((item) => (
                      <option key={item.contractCode} value={item.contractCode}>
                        {item.contractCode} ({item.roomCode})
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              )}
            </div>

            <FieldSeparator>Chỉ số & thời gian ghi nhận</FieldSeparator>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mr-prev">Chỉ số cũ ({unitLabel})</FieldLabel>
                <Input
                  id="mr-prev"
                  type="number"
                  step="0.001"
                  min="0"
                  value={previousValueText}
                  onChange={(e) => setPreviousValueText(e.target.value)}
                  className="tabular-nums"
                />
                <FieldDescription>
                  Tự gợi ý theo chỉ số kỳ trước của phòng.
                </FieldDescription>
              </Field>

              <Field data-invalid={isNegativeConsumption ? true : undefined}>
                <FieldLabel htmlFor="mr-curr">
                  Chỉ số mới ({unitLabel}){' '}
                  <span className="text-[var(--status-overdue)]" aria-hidden="true">
                    *
                  </span>
                </FieldLabel>
                <Input
                  id="mr-curr"
                  type="number"
                  step="0.001"
                  min="0"
                  placeholder={`>= ${previousValueText || '0'}`}
                  value={currentValueText}
                  onChange={(e) => setCurrentValueText(e.target.value)}
                  aria-invalid={isNegativeConsumption}
                  className="tabular-nums"
                />
                {isNegativeConsumption && (
                  <FieldError>Không chấp nhận chỉ số mới nhỏ hơn chỉ số cũ.</FieldError>
                )}
              </Field>
            </div>

            <div className="grid items-end gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mr-read-at">Ngày và giờ ghi nhận</FieldLabel>
                <DateTimePicker
                  id="mr-read-at"
                  timeId="mr-read-at-time"
                  value={readAt}
                  onChange={setReadAt}
                />
              </Field>

              <div className="flex h-9 items-center justify-between rounded-md border border-border bg-muted/40 px-3 text-sm">
                <span className="text-muted-foreground">Sản lượng tiêu thụ</span>
                {previewConsumption === null ? (
                  <span className="text-xs text-muted-foreground">Chờ nhập chỉ số mới</span>
                ) : previewConsumption < 0 ? (
                  <span className="font-medium text-[var(--status-overdue)] tabular-nums">
                    {formatNumber(previewConsumption)} {unitLabel}
                  </span>
                ) : (
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatNumber(previewConsumption)} {unitLabel}
                  </span>
                )}
              </div>
            </div>

            <EvidenceUploadField
              id="mr-evidence-file"
              label="Ảnh chụp mặt đồng hồ"
              required
              accept="image/png,image/jpeg,image/webp"
              value={evidence}
              sampleCodePrefix={utility === 'electricity' ? 'IMG_E' : 'IMG_W'}
              sampleTitle={`Ảnh đồng hồ ${utility === 'electricity' ? 'điện' : 'nước'} ${roomCode}`}
              hint="Bắt buộc đính kèm ảnh đồng hồ trước khi lưu; sau khi lên hóa đơn chỉ số sẽ khóa bất biến."
              onChange={setEvidence}
            />

            {isEditMode && (
              <Field>
                <FieldLabel htmlFor="mr-audit-note">
                  Lý do chỉnh sửa (Audit note){' '}
                  <span className="text-[var(--status-overdue)]" aria-hidden="true">
                    *
                  </span>
                </FieldLabel>
                <Textarea
                  id="mr-audit-note"
                  rows={2}
                  placeholder="Ví dụ: Đọc nhầm chữ số hàng đơn vị từ ảnh đồng hồ, điều chỉnh lại trước khi phát hành kỳ."
                  value={auditNote}
                  onChange={(e) => setAuditNote(e.target.value)}
                  className="min-h-14"
                />
              </Field>
            )}
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter className="border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button type="submit">
            {isEditMode ? 'Lưu điều chỉnh chỉ số' : 'Lưu chỉ số thủ công'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
