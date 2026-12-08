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
import { uploadFileApi } from '@/lib/files-api';
import type {
  ReadingPurpose,
  UtilityKind,
} from '@/features/admin/data/sample-portal-data';
import {
  formatNumber,
  getCurrentDateTimeLocalValue,
} from '@/features/admin/lib/format';
import {
  createMeterReadingApi,
  fetchLatestMeterReading,
  fetchUtilityEstimate,
  type UtilityEstimate,
  fetchMeterReadingByIdApi,
  updateMeterReadingApi,
  type ApiMeterReadingItem,
  type ApiMeterReadingOptions,
} from '@/features/admin/lib/utilities-api';

export interface ManualReadingPreset {
  roomId?: string;
  utility?: UtilityKind;
  billingPeriodId?: string;
}

interface ManualReadingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options?: ApiMeterReadingOptions | null;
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
  options = null,
  editingApiReading = null,
  preset = null,
  onSaved,
}: ManualReadingDialogProps) {
  const isEditMode = editingApiReading !== null;

  const [roomId, setRoomId] = React.useState('');
  const [roomCode, setRoomCode] = React.useState('');
  const [utility, setUtility] = React.useState<UtilityKind>('electricity');
  const [purpose, setPurpose] = React.useState<ReadingPurpose>('period_close');
  const [billingPeriodId, setBillingPeriodId] = React.useState('');
  const [contractId, setContractId] = React.useState('');
  const [previousReadingId, setPreviousReadingId] = React.useState<string | undefined>(
    undefined,
  );
  const [previousValueText, setPreviousValueText] = React.useState('');
  const [estimate,setEstimate]=React.useState<UtilityEstimate|null>(null);
  const [estimateError,setEstimateError]=React.useState('');
  const [estimateLoading,setEstimateLoading]=React.useState(false);
  const suggestionSeq=React.useRef(0);
  const [priceRefresh,setPriceRefresh]=React.useState(0);
  const [currentValueText, setCurrentValueText] = React.useState('');
  const [readAt, setReadAt] = React.useState(getCurrentDateTimeLocalValue());
  const [evidence, setEvidence] = React.useState<EvidenceAttachmentValue | null>(null);
  const [originalEvidenceUrl, setOriginalEvidenceUrl] = React.useState<string | undefined>(
    undefined,
  );
  const [activeEtag, setActiveEtag] = React.useState<string | undefined>(undefined);
  const [auditNote, setAuditNote] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [loadingSuggestion, setLoadingSuggestion] = React.useState(false);

  const loadLatestApiSuggestion = React.useCallback(
    async (targetRoomId: string, targetUtility: UtilityKind) => {
      if (!targetRoomId) return;
      const seq=++suggestionSeq.current;
      setLoadingSuggestion(true);
      try {
        const suggestion = await fetchLatestMeterReading(targetRoomId, targetUtility);
        if(seq!==suggestionSeq.current)return;
        setPreviousReadingId(suggestion.previousReadingId ?? undefined);
        setPreviousValueText(suggestion.previousReadingId?String(suggestion.previousValue):"");
      } catch {
        if(seq!==suggestionSeq.current)return;
        setPreviousReadingId(undefined);
        setPreviousValueText('');
        setFormError('Không tải được chỉ số cũ. Vui lòng kiểm tra lại.');
      } finally {
        if(seq===suggestionSeq.current)setLoadingSuggestion(false);
      }
    },
    [],
  );

  // M7: Chỉ hiển thị các hợp đồng thuộc đúng phòng đang chọn khi chốt trả phòng (move_out)
  const roomContracts = React.useMemo(
    () => (options?.contracts ?? []).filter((c) => c.roomId === roomId),
    [options, roomId],
  );

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setSaving(false);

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
      setOriginalEvidenceUrl(editingApiReading.evidencePreviewUrl ?? undefined);
      setActiveEtag(editingApiReading.etag);
      setAuditNote(editingApiReading.auditNote ?? '');

      // M6 & M3: Tải chi tiết chỉ số khi danh sách không nhúng sẵn ảnh base64 hoặc ETag mới nhất
      if (!editingApiReading.evidencePreviewUrl || !editingApiReading.etag) {
        let active = true;
        void fetchMeterReadingByIdApi(editingApiReading.id)
          .then((detail) => {
            if (!active) return;
            setActiveEtag(detail.etag);
            setOriginalEvidenceUrl(detail.evidencePreviewUrl ?? undefined);
            setEvidence((prev) => ({
              evidenceCode: prev?.evidenceCode ?? detail.evidenceCode,
              fileName: prev?.fileName ?? detail.evidenceFileName ?? undefined,
              previewUrl: prev?.previewUrl ?? detail.evidencePreviewUrl ?? undefined,
            }));
          })
          .catch(() => {
            // Keep existing fields if detail fetch fails
          });
        return () => {
          active = false;
        };
      }
      return;
    }

    const firstRoom =
      (preset?.roomId
        ? options?.rooms.find((r) => r.id === preset.roomId)
        : undefined) ?? options?.rooms[0];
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
    setContractId(matchedContract?.id ?? '');
    setPreviousReadingId(undefined);
    setPreviousValueText('');
    setCurrentValueText('');
    setReadAt(getCurrentDateTimeLocalValue());
    setEvidence(null);
    setOriginalEvidenceUrl(undefined);
    setActiveEtag(undefined);
    setAuditNote('');
    if (nextRoomId) {
      void loadLatestApiSuggestion(nextRoomId, nextUtility);
    }
  }, [open, options, editingApiReading, preset, loadLatestApiSuggestion]);

  const handleRoomOrUtilityChange = (nextRoomId: string, nextUtility: UtilityKind) => {
    setUtility(nextUtility);
    setRoomId(nextRoomId);
    const room = options?.rooms.find((r) => r.id === nextRoomId);
    setRoomCode(room?.code ?? '');
    const matchedContract = options?.contracts.find((c) => c.roomId === nextRoomId);
    setContractId(matchedContract?.id ?? '');
    void loadLatestApiSuggestion(nextRoomId, nextUtility);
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

  React.useEffect(()=>{const onFocus=()=>setPriceRefresh(n=>n+1);window.addEventListener('focus',onFocus);return()=>window.removeEventListener('focus',onFocus);},[]);
  React.useEffect(()=>{
    setEstimate(null);setEstimateError('');
    if(!open||previewConsumption===null||previewConsumption<0||(purpose==='period_close'&&!billingPeriodId)){setEstimateLoading(false);return;}
    let active=true;setEstimateLoading(true);
    const timer=window.setTimeout(()=>{
      void fetchUtilityEstimate(utility,previewConsumption,purpose==='period_close'?billingPeriodId:undefined,localDateTimeInputToIso(readAt)).then(value=>{if(active)setEstimate(value);}).catch((e:unknown)=>{if(active)setEstimateError(e instanceof Error?e.message:'Không tính được giá.');}).finally(()=>{if(active)setEstimateLoading(false);});
    },250);
    return()=>{active=false;window.clearTimeout(timer);};
  },[open,previewConsumption,purpose,billingPeriodId,utility,readAt,priceRefresh]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (loadingSuggestion || !hasValidNumbers || isNegativeConsumption || prevNumber<0) {
      setFormError('Vui lòng nhập đầy đủ chỉ số cũ và chỉ số mới hợp lệ.');
      return;
    }

    if (!evidence?.evidenceCode) {
      setFormError('Bắt buộc tải lên hoặc chọn ảnh đồng hồ làm chứng từ đối soát.');
      return;
    }

    if (!isEditMode && !evidence.file && !evidence.fileId) {
      setFormError('Vui lòng chọn ảnh đồng hồ hợp lệ (JPEG, PNG hoặc WebP).');
      return;
    }
    if (!isEditMode && purpose === 'period_close' && !billingPeriodId) {
      setFormError('Chưa có kỳ tính phí. Vui lòng tạo kỳ tính phí trước khi chốt số.');
      return;
    }
    if (!isEditMode && purpose === 'move_out' && !contractId) {
      setFormError('Phòng đang chọn chưa có hợp đồng hiệu lực để chốt trả phòng.');
      return;
    }

    setSaving(true);
    try {
      let resolvedFileId = evidence.fileId;
      let resolvedFileName = evidence.fileName;
      if (evidence.file) {
        const uploaded = await uploadFileApi(evidence.file, 'meter_evidence', {
          fileName: evidence.fileName,
        });
        resolvedFileId = uploaded.id;
        resolvedFileName = uploaded.fileName;
      }

      if (isEditMode && editingApiReading) {
        const updated = await updateMeterReadingApi(
          editingApiReading.id,
          {
            previousValue: editingApiReading.previousReadingId ? undefined : prevNumber,
            currentValue: currNumber,
            readAt: localDateTimeInputToIso(readAt),
            evidenceCode: evidence.evidenceCode,
            evidenceFileName: resolvedFileName,
            evidenceFileId:
              resolvedFileId && evidence.previewUrl !== originalEvidenceUrl
                ? resolvedFileId
                : undefined,
            auditNote,
          },
          activeEtag ?? editingApiReading.etag,
        );
        onSaved?.(
          `Đã cập nhật chỉ số ${updated.utility === 'electricity' ? 'điện' : 'nước'} phòng ${updated.roomCode} (${formatNumber(updated.consumption)} ${updated.unit}).`,
        );
        onOpenChange(false);
      } else {
        if (!resolvedFileId) {
          setFormError('Không thể tải ảnh đồng hồ lên hệ thống lưu trữ.');
          return;
        }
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
          evidenceFileName: resolvedFileName,
          evidenceFileId: resolvedFileId,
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
  };

  const editingRoomTitle = editingApiReading?.roomCode ?? roomCode;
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
              </Field>

              <Field>
                <FieldLabel htmlFor="mr-utility">Loại công tơ</FieldLabel>
                <NativeSelect
                  id="mr-utility"
                  value={utility}
                  disabled={isEditMode}
                  onChange={(e) =>
                    handleRoomOrUtilityChange(roomId, e.target.value as UtilityKind)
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
                    {(options?.billingPeriods ?? []).length === 0 ? (
                      <option value="">Chưa có kỳ tính phí</option>
                    ) : (
                      (options?.billingPeriods ?? []).map((period) => (
                        <option key={period.id} value={period.id}>
                          {period.label} ({period.code})
                        </option>
                      ))
                    )}
                  </NativeSelect>
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor="mr-contract">Hợp đồng trả phòng</FieldLabel>
                  <NativeSelect
                    id="mr-contract"
                    value={contractId}
                    disabled={isEditMode || roomContracts.length === 0}
                    onChange={(e) => setContractId(e.target.value)}
                  >
                    {roomContracts.length === 0 ? (
                      <option value="">Phòng này chưa có hợp đồng hiệu lực</option>
                    ) : (
                      roomContracts.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.contractCode} · {item.roomCode} ({item.residentName})
                        </option>
                      ))
                    )}
                  </NativeSelect>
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
                  disabled={prevLockedByChain}
                  onChange={(e) => setPreviousValueText(e.target.value)}
                  className="tabular-nums"
                />
                <FieldDescription>
                  {prevLockedByChain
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

            <div className="rounded-md border border-border bg-slate-50 px-3 py-2 text-sm">
              <div className="flex justify-between gap-2"><span>Tiền điện/nước dự kiến của phòng</span><strong>{estimateLoading?"Đang tính...":estimate?formatNumber(estimate.amountVnd)+" đ":previewConsumption===null||previewConsumption<0?"Nhập đủ chỉ số":"Chưa có đơn giá"}</strong></div>
              {estimate?.unitPriceVnd!=null&&<p className="text-xs text-muted-foreground mt-1">Đơn giá: {formatNumber(estimate.unitPriceVnd)} đ/{unitLabel}</p>}
              {estimateError&&<p className="text-xs text-destructive">{estimateError}</p>}
              {!estimate&&previewConsumption!==null&&previewConsumption>=0&&!estimateLoading&&!estimateError&&<p className="text-xs text-muted-foreground">Chưa có biểu giá phù hợp. <a href="/admin/settings?tab=pricing" target="_blank" rel="noreferrer" className="underline text-blue-700">Thiết lập đơn giá</a> rồi quay lại form.</p>}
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
          <Button type="submit" isDisabled={saving||loadingSuggestion||isNegativeConsumption||!hasValidNumbers}>
            {saving && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {isEditMode ? 'Lưu điều chỉnh chỉ số' : 'Lưu chỉ số thủ công'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
