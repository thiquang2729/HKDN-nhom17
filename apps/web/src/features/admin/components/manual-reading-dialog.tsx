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
import {
  createMeterReadingApi,
  fetchLatestMeterReading,
  updateMeterReadingApi,
  type ApiMeterReadingItem,
  type ApiMeterReadingOptions,
} from '@/features/admin/lib/utilities-api';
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
  liveMode?: boolean;
  options?: ApiMeterReadingOptions | null;
  editingReading?: ManualReadingSampleItem | null;
  editingApiReading?: ApiMeterReadingItem | null;
  preset?: ManualReadingPreset | null;
  onSaved?: (message: string) => void;
}

function isoToLocalDateTimeInput(isoValue: string): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return getCurrentDateTimeLocalValue();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localDateTimeInputToIso(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

export function ManualReadingDialog({
  open,
  onOpenChange,
  role,
  liveMode = false,
  options = null,
  editingReading = null,
  editingApiReading = null,
  preset = null,
  onSaved,
}: ManualReadingDialogProps) {
  const {
    getLatestReadingSuggestion,
    recordManualReading,
    correctUnusedManualReading,
  } = useAdminSampleStore();

  const isEditMode = liveMode ? editingApiReading !== null : editingReading !== null;

  const [roomId, setRoomId] = React.useState('');
  const [roomCode, setRoomCode] = React.useState('P.305');
  const [utility, setUtility] = React.useState<UtilityKind>('electricity');
  const [purpose, setPurpose] = React.useState<ReadingPurpose>('period_close');
  const [billingPeriodId, setBillingPeriodId] = React.useState(
    SAMPLE_BILLING_PERIODS[0]?.id ?? 'bp-2026-10',
  );
  const [contractId, setContractId] = React.useState('');
  const [contractCode, setContractCode] = React.useState('HD-2026-305');
  const [previousReadingId, setPreviousReadingId] = React.useState<string | undefined>(
    undefined,
  );
  const [previousValueText, setPreviousValueText] = React.useState('0');
  const [currentValueText, setCurrentValueText] = React.useState('');
  const [readAt, setReadAt] = React.useState(getCurrentDateTimeLocalValue());
  const [evidence, setEvidence] = React.useState<EvidenceAttachmentValue | null>(null);
  const [auditNote, setAuditNote] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [loadingSuggestion, setLoadingSuggestion] = React.useState(false);

  const loadLatestApiSuggestion = React.useCallback(
    async (targetRoomId: string, targetUtility: UtilityKind) => {
      if (!targetRoomId) return;
      setLoadingSuggestion(true);
      try {
        const suggestion = await fetchLatestMeterReading(targetRoomId, targetUtility);
        setPreviousReadingId(suggestion.previousReadingId ?? undefined);
        setPreviousValueText(String(suggestion.previousValue));
      } catch {
        setPreviousReadingId(undefined);
        setPreviousValueText('0');
      } finally {
        setLoadingSuggestion(false);
      }
    },
    [],
  );

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setSaving(false);

    if (liveMode) {
      if (editingApiReading) {
        setRoomId(editingApiReading.roomId);
        setRoomCode(editingApiReading.roomCode);
        setUtility(editingApiReading.utility);
        setPurpose(editingApiReading.purpose);
        setBillingPeriodId(editingApiReading.billingPeriodId ?? '');
        setContractId(editingApiReading.contractId ?? '');
        setPreviousReadingId(editingApiReading.previousReadingId ?? undefined);
        setPreviousValueText(String(editingApiReading.previousValue));
        setCurrentValueText(String(editingApiReading.currentValue));
        setReadAt(isoToLocalDateTimeInput(editingApiReading.readAt));
        setEvidence({
          evidenceCode: editingApiReading.evidenceCode,
          fileName: editingApiReading.evidenceFileName ?? undefined,
          previewUrl: editingApiReading.evidencePreviewUrl ?? undefined,
        });
        setAuditNote(editingApiReading.auditNote ?? '');
        return;
      }

      const firstRoom = options?.rooms[0];
      const nextRoomId = firstRoom?.id ?? '';
      const nextRoomCode = firstRoom?.code ?? '';
      const nextUtility = preset?.utility ?? 'electricity';
      const nextPeriod = preset?.billingPeriodId ?? options?.billingPeriods[0]?.id ?? '';
      const matchedContract = options?.contracts.find((c) => c.roomId === nextRoomId);

      setRoomId(nextRoomId);
      setRoomCode(nextRoomCode);
      setUtility(nextUtility);
      setPurpose('period_close');
      setBillingPeriodId(nextPeriod);
      setContractId(matchedContract?.id ?? options?.contracts[0]?.id ?? '');
      setPreviousReadingId(undefined);
      setPreviousValueText('0');
      setCurrentValueText('');
      setReadAt(getCurrentDateTimeLocalValue());
      setEvidence(null);
      setAuditNote('');
      if (nextRoomId) {
        void loadLatestApiSuggestion(nextRoomId, nextUtility);
      }
      return;
    }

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
  }, [
    open,
    liveMode,
    options,
    editingReading,
    editingApiReading,
    preset,
    getLatestReadingSuggestion,
    loadLatestApiSuggestion,
  ]);

  const handleRoomOrUtilityChange = (nextRoomKey: string, nextUtility: UtilityKind) => {
    setUtility(nextUtility);
    if (liveMode) {
      setRoomId(nextRoomKey);
      const room = options?.rooms.find((r) => r.id === nextRoomKey);
      setRoomCode(room?.code ?? '');
      const matchedContract = options?.contracts.find((c) => c.roomId === nextRoomKey);
      if (matchedContract) {
        setContractId(matchedContract.id);
      }
      void loadLatestApiSuggestion(nextRoomKey, nextUtility);
      return;
    }

    setRoomCode(nextRoomKey);
    const matchedContract = SAMPLE_ROOM_CONTRACTS.find((c) => c.roomCode === nextRoomKey);
    if (matchedContract) {
      setContractCode(matchedContract.contractCode);
    }
    const suggestion = getLatestReadingSuggestion(nextRoomKey, nextUtility);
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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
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

    if (liveMode) {
      if (!isEditMode && !evidence.previewUrl?.startsWith('data:image/')) {
        setFormError('Ảnh đồng hồ phải là tệp ảnh JPEG, PNG hoặc WebP hợp lệ.');
        return;
      }
      if (!isEditMode && purpose === 'period_close' && !billingPeriodId) {
        setFormError('Chưa có kỳ tính phí. Vui lòng tạo kỳ tính phí trước khi chốt số.');
        return;
      }
      if (!isEditMode && purpose === 'move_out' && !contractId) {
        setFormError('Vui lòng chọn hợp đồng trả phòng tương ứng.');
        return;
      }

      setSaving(true);
      try {
        if (isEditMode && editingApiReading) {
          const updated = await updateMeterReadingApi(editingApiReading.id, {
            previousValue: editingApiReading.previousReadingId ? undefined : prevNumber,
            currentValue: currNumber,
            readAt: localDateTimeInputToIso(readAt),
            evidenceCode: evidence.evidenceCode,
            evidenceFileName: evidence.fileName,
            evidenceDataUrl:
              evidence.previewUrl &&
              evidence.previewUrl !== editingApiReading.evidencePreviewUrl
                ? evidence.previewUrl
                : undefined,
            auditNote,
          });
          onSaved?.(
            `Đã cập nhật chỉ số ${updated.utility === 'electricity' ? 'điện' : 'nước'} phòng ${updated.roomCode} (${formatNumber(updated.consumption)} ${updated.unit}).`,
          );
          onOpenChange(false);
        } else {
          const created = await createMeterReadingApi({
            roomId,
            utility,
            purpose,
            billingPeriodId: purpose === 'period_close' ? billingPeriodId : undefined,
            contractId: purpose === 'move_out' ? contractId : undefined,
            previousReadingId,
            previousValue: prevNumber,
            currentValue: currNumber,
            readAt: localDateTimeInputToIso(readAt),
            evidenceCode: evidence.evidenceCode,
            evidenceFileName: evidence.fileName,
            evidenceDataUrl: evidence.previewUrl!,
          });
          onSaved?.(
            `Đã lưu chỉ số ${created.utility === 'electricity' ? 'điện' : 'nước'} phòng ${created.roomCode} (${formatNumber(created.consumption)} ${created.unit}) kèm ảnh ${created.evidenceCode}.`,
          );
          onOpenChange(false);
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Không thể lưu chỉ số điện nước.');
      } finally {
        setSaving(false);
      }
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

  const editingRoomTitle = liveMode
    ? editingApiReading?.roomCode ?? roomCode
    : editingReading?.roomCode ?? roomCode;

  const prevLockedByChain = Boolean(previousReadingId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>
          {isEditMode
            ? `Điều chỉnh chỉ số · ${editingRoomTitle}`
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
                {liveMode ? (
                  <NativeSelect
                    id="mr-room"
                    value={roomId}
                    disabled={isEditMode}
                    onChange={(e) => handleRoomOrUtilityChange(e.target.value, utility)}
                  >
                    {(options?.rooms ?? []).length === 0 ? (
                      <option value="">Chưa có phòng nào</option>
                    ) : (
                      (options?.rooms ?? []).map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.code} · Tầng {item.floor}
                        </option>
                      ))
                    )}
                  </NativeSelect>
                ) : (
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
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="mr-utility">Loại công tơ</FieldLabel>
                <NativeSelect
                  id="mr-utility"
                  value={utility}
                  disabled={isEditMode}
                  onChange={(e) =>
                    handleRoomOrUtilityChange(
                      liveMode ? roomId : roomCode,
                      e.target.value as UtilityKind,
                    )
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
                    {liveMode ? (
                      (options?.billingPeriods ?? []).length === 0 ? (
                        <option value="">Chưa có kỳ tính phí</option>
                      ) : (
                        (options?.billingPeriods ?? []).map((period) => (
                          <option key={period.id} value={period.id}>
                            {period.label} ({period.code})
                          </option>
                        ))
                      )
                    ) : (
                      SAMPLE_BILLING_PERIODS.map((period) => (
                        <option key={period.id} value={period.id}>
                          {period.label}
                        </option>
                      ))
                    )}
                  </NativeSelect>
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor="mr-contract">Hợp đồng trả phòng</FieldLabel>
                  {liveMode ? (
                    <NativeSelect
                      id="mr-contract"
                      value={contractId}
                      disabled={isEditMode}
                      onChange={(e) => setContractId(e.target.value)}
                    >
                      {(options?.contracts ?? []).length === 0 ? (
                        <option value="">Chưa có hợp đồng hiệu lực</option>
                      ) : (
                        (options?.contracts ?? []).map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.contractCode} · {item.roomCode} ({item.residentName})
                          </option>
                        ))
                      )}
                    </NativeSelect>
                  ) : (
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
                  )}
                </Field>
              )}
            </div>

            <FieldSeparator>Chỉ số &amp; thời gian ghi nhận</FieldSeparator>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mr-prev">
                  Chỉ số cũ ({unitLabel})
                  {loadingSuggestion && <Spinner className="ml-1.5 inline size-3" />}
                </FieldLabel>
                <Input
                  id="mr-prev"
                  type="number"
                  step="0.001"
                  min="0"
                  value={previousValueText}
                  disabled={liveMode && prevLockedByChain}
                  onChange={(e) => setPreviousValueText(e.target.value)}
                  className="tabular-nums"
                />
                <FieldDescription>
                  {liveMode && prevLockedByChain
                    ? 'Khớp tự động với chỉ số liền trước của phòng.'
                    : 'Tự gợi ý theo chỉ số kỳ trước của phòng.'}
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
              hint="Bắt buộc đính kèm ảnh đồng hồ (JPEG/PNG/WebP); sau khi lên hóa đơn chỉ số sẽ khóa bất biến."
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
                  placeholder="Nêu lý do điều chỉnh chỉ số trước khi phát hành kỳ."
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
          <Button
            type="button"
            variant="outline"
            isDisabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" isDisabled={saving}>
            {saving && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {isEditMode ? 'Lưu điều chỉnh chỉ số' : 'Lưu chỉ số thủ công'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
