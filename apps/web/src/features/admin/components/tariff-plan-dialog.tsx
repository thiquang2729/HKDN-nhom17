import * as React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
  addOneDayIsoDate,
  formatVnd,
  formatVndInWords,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';
import {
  type ApiPricingMethod,
  type ApiTariffPlan,
  type ApiUtilityKind,
  type TariffTierPayload,
  createTariffPlanApi,
  updateTariffPlanApi,
} from '@/features/admin/lib/settings-api';

interface InlineTierRow {
  key: string;
  fromQuantity: string;
  toQuantity: string;
  unitPriceVnd: string;
}

function buildDefaultTieredRows(utility: ApiUtilityKind): InlineTierRow[] {
  if (utility === 'electricity') {
    return [
      { key: 't-1', fromQuantity: '0', toQuantity: '50', unitPriceVnd: '2500' },
      { key: 't-2', fromQuantity: '50', toQuantity: '', unitPriceVnd: '3500' },
    ];
  }
  return [
    { key: 't-1', fromQuantity: '0', toQuantity: '10', unitPriceVnd: '18000' },
    { key: 't-2', fromQuantity: '10', toQuantity: '', unitPriceVnd: '25000' },
  ];
}

function planToTieredRows(plan: ApiTariffPlan): InlineTierRow[] {
  const sorted = [...plan.tiers].sort((a, b) => a.position - b.position);
  if (sorted.length < 2) {
    return buildDefaultTieredRows(plan.utility);
  }
  return sorted.map((t, idx) => ({
    key: t.id || `t-${idx + 1}`,
    fromQuantity: String(t.fromQuantity),
    toQuantity: t.toQuantity === null ? '' : String(t.toQuantity),
    unitPriceVnd: String(t.unitPriceVnd),
  }));
}

export interface TariffPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingPlan?: ApiTariffPlan | null;
  presetVersionFromPlan?: ApiTariffPlan | null;
  onSaved?: (plan: ApiTariffPlan, message: string, shouldOpenTiers: boolean) => void;
}

export function TariffPlanDialog({
  open,
  onOpenChange,
  editingPlan = null,
  presetVersionFromPlan = null,
  onSaved,
}: TariffPlanDialogProps) {
  const isEditMode = editingPlan !== null;

  const [utility, setUtility] = React.useState<ApiUtilityKind>('electricity');
  const [pricingMethod, setPricingMethod] = React.useState<ApiPricingMethod>('fixed');
  const [name, setName] = React.useState('');
  const [validFrom, setValidFrom] = React.useState(getCurrentIsoDate());
  const [validTo, setValidTo] = React.useState<string | null>(null);
  const [fixedPriceText, setFixedPriceText] = React.useState('3500');
  const [tierRows, setTierRows] = React.useState<InlineTierRow[]>(() =>
    buildDefaultTieredRows('electricity'),
  );
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingPlan) {
      setUtility(editingPlan.utility);
      setPricingMethod(editingPlan.pricingMethod);
      setName(editingPlan.name);
      setValidFrom(editingPlan.validFrom);
      setValidTo(editingPlan.validTo);
      setFixedPriceText(
        editingPlan.pricingMethod === 'fixed' && editingPlan.tiers[0]
          ? String(editingPlan.tiers[0].unitPriceVnd)
          : editingPlan.utility === 'electricity'
            ? '3500'
            : '22000',
      );
      setTierRows(planToTieredRows(editingPlan));
      return;
    }

    if (presetVersionFromPlan) {
      const todayIso = getCurrentIsoDate();
      const baseAnchor =
        presetVersionFromPlan.validFrom > todayIso
          ? presetVersionFromPlan.validFrom
          : todayIso;
      const nextStart = presetVersionFromPlan.validTo
        ? addOneDayIsoDate(presetVersionFromPlan.validTo)
        : addOneDayIsoDate(baseAnchor);
      setUtility(presetVersionFromPlan.utility);
      setPricingMethod(presetVersionFromPlan.pricingMethod);
      setName(`${presetVersionFromPlan.name} (phiên bản mới)`);
      setValidFrom(nextStart);
      setValidTo(null);
      const basePrice =
        presetVersionFromPlan.tiers[0]?.unitPriceVnd ??
        (presetVersionFromPlan.utility === 'electricity' ? 3500 : 22000);
      setFixedPriceText(String(basePrice));
      setTierRows(planToTieredRows(presetVersionFromPlan));
      return;
    }

    setUtility('electricity');
    setPricingMethod('fixed');
    setName('');
    setValidFrom(getCurrentIsoDate());
    setValidTo(null);
    setFixedPriceText('3500');
    setTierRows(buildDefaultTieredRows('electricity'));
  }, [open, editingPlan, presetVersionFromPlan]);

  const parsedFixedPrice = Number(fixedPriceText.replace(/[.,\s]/g, ''));
  const hasFixedPrice = fixedPriceText.trim() !== '';
  const validFixedPrice = Number.isSafeInteger(parsedFixedPrice) && parsedFixedPrice >= 0;
  const fixedPriceWords =
    hasFixedPrice && validFixedPrice ? formatVndInWords(parsedFixedPrice) : '';

  const unitLabel = utility === 'electricity' ? 'kWh' : 'm³';

  const handleTierRowChange = (
    index: number,
    field: 'fromQuantity' | 'toQuantity' | 'unitPriceVnd',
    value: string,
  ) => {
    setTierRows((current) => {
      const next = current.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      );
      if (field === 'toQuantity' && index + 1 < next.length) {
        next[index + 1] = { ...next[index + 1]!, fromQuantity: value };
      }
      return next;
    });
  };

  const handleAddTierRow = () => {
    setTierRows((current) => {
      const last = current[current.length - 1];
      const step = utility === 'electricity' ? 50 : 10;
      const nextFrom = last?.toQuantity.trim()
        ? last.toQuantity.trim()
        : String((Number(last?.fromQuantity) || 0) + step);
      const closedPrev = current.map((row, idx) =>
        idx === current.length - 1 && !row.toQuantity.trim()
          ? { ...row, toQuantity: nextFrom }
          : row,
      );
      return [
        ...closedPrev,
        {
          key: `t-${Date.now()}-${closedPrev.length + 1}`,
          fromQuantity: nextFrom,
          toQuantity: '',
          unitPriceVnd: last?.unitPriceVnd ?? '0',
        },
      ];
    });
  };

  const handleRemoveTierRow = (index: number) => {
    setTierRows((current) => {
      if (current.length <= 2) return current;
      const filtered = current.filter((_, idx) => idx !== index);
      return filtered.map((row, idx) => {
        if (idx === 0) return { ...row, fromQuantity: '0' };
        if (idx === filtered.length - 1) {
          return {
            ...row,
            fromQuantity: filtered[idx - 1]?.toQuantity ?? row.fromQuantity,
            toQuantity: '',
          };
        }
        return { ...row, fromQuantity: filtered[idx - 1]?.toQuantity ?? row.fromQuantity };
      });
    });
  };

  const parseTieredPayload = (): { ok: true; tiers: TariffTierPayload[] } | { ok: false; error: string } => {
    if (tierRows.length < 2) {
      return { ok: false, error: 'Biểu giá bậc thang cần tối thiểu 2 bậc lũy tiến.' };
    }
    const tiers: TariffTierPayload[] = [];
    for (let i = 0; i < tierRows.length; i++) {
      const row = tierRows[i]!;
      const isLast = i === tierRows.length - 1;
      const fromQty = Number(row.fromQuantity);
      const toRaw = row.toQuantity.trim();
      const toQty = isLast ? (toRaw === '' ? null : Number(toRaw)) : Number(toRaw);
      const unitPrice = Number(row.unitPriceVnd.replace(/[.,\s]/g, ''));

      if (!Number.isFinite(fromQty) || fromQty < 0) {
        return { ok: false, error: `Bậc ${i + 1}: ngưỡng bắt đầu không hợp lệ.` };
      }
      if (!isLast && (toRaw === '' || !Number.isFinite(toQty!) || toQty! <= fromQty)) {
        return { ok: false, error: `Bậc ${i + 1}: ngưỡng trên phải lớn hơn ${fromQty}.` };
      }
      if (isLast && toQty !== null) {
        return { ok: false, error: `Bậc cuối (${i + 1}) phải để trống ngưỡng trên (áp dụng đến ∞).` };
      }
      if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) {
        return { ok: false, error: `Bậc ${i + 1}: đơn giá phải là số nguyên không âm.` };
      }
      tiers.push({
        position: i + 1,
        fromQuantity: fromQty,
        toQuantity: toQty,
        unitPriceVnd: unitPrice,
      });
    }
    return { ok: true, tiers };
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setFormError(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError('Tên biểu giá cần ít nhất 2 ký tự.');
      return;
    }

    if (!validFrom) {
      setFormError('Vui lòng chọn ngày bắt đầu hiệu lực.');
      return;
    }

    if (validTo && validTo < validFrom) {
      setFormError('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }

    let tiersPayload: TariffTierPayload[];
    if (pricingMethod === 'fixed') {
      if (!hasFixedPrice || !validFixedPrice) {
        setFormError('Đơn giá cố định phải là số nguyên không âm.');
        return;
      }
      tiersPayload = [
        {
          position: 1,
          fromQuantity: 0,
          toQuantity: null,
          unitPriceVnd: parsedFixedPrice,
        },
      ];
    } else {
      const parsed = parseTieredPayload();
      if (!parsed.ok) {
        setFormError(parsed.error);
        return;
      }
      tiersPayload = parsed.tiers;
    }

    setIsSaving(true);
    try {
      if (isEditMode && editingPlan) {
        const payload = editingPlan.usedOnIssuedInvoice
          ? { validTo }
          : {
              name: trimmedName,
              pricingMethod,
              validFrom,
              validTo,
              tiers: tiersPayload,
            };
        const updated = await updateTariffPlanApi(
          editingPlan.id,
          payload,
          editingPlan.etag,
        );
        onSaved?.(updated, `Đã cập nhật biểu giá "${updated.name}".`, false);
        onOpenChange(false);
        return;
      }

      const created = await createTariffPlanApi({
        utility,
        name: trimmedName,
        pricingMethod,
        validFrom,
        validTo,
        tiers: tiersPayload,
      });

      onSaved?.(created, `Đã tạo biểu giá "${created.name}".`, false);
      onOpenChange(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Không lưu được biểu giá.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const lockedImmutableFields = Boolean(editingPlan?.usedOnIssuedInvoice);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSaving) return;
        onOpenChange(nextOpen);
      }}
      className="max-w-xl"
    >
      <DialogHeader>
        <DialogTitle>
          {isEditMode
            ? 'Chỉnh sửa biểu giá'
            : presetVersionFromPlan
              ? 'Tạo phiên bản biểu giá mới'
              : 'Thêm biểu giá điện / nước'}
        </DialogTitle>
        <DialogDescription>
          Khoảng hiệu lực không được chồng lấn với biểu giá cùng loại tiện ích.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tariff-utility">Loại tiện ích</FieldLabel>
                <Select
                  value={utility}
                  disabled={isEditMode || presetVersionFromPlan !== null}
                  onValueChange={(value) => {
                    const nextUtility = value as ApiUtilityKind;
                    setUtility(nextUtility);
                    if (!isEditMode) {
                      setFixedPriceText(nextUtility === 'electricity' ? '3500' : '22000');
                      setTierRows(buildDefaultTieredRows(nextUtility));
                    }
                  }}
                >
                  <SelectTrigger id="tariff-utility" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="electricity">Điện (kWh)</SelectItem>
                    <SelectItem value="water">Nước (m³)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="tariff-method">Phương thức tính</FieldLabel>
                <Select
                  value={pricingMethod}
                  disabled={lockedImmutableFields}
                  onValueChange={(value) => setPricingMethod(value as ApiPricingMethod)}
                >
                  <SelectTrigger id="tariff-method" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Giá cố định (1 bậc)</SelectItem>
                    <SelectItem value="tiered">Bậc thang lũy tiến</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="tariff-name">Tên biểu giá</FieldLabel>
              <Input
                id="tariff-name"
                value={name}
                disabled={lockedImmutableFields}
                onChange={(event) => setName(event.target.value)}
                placeholder={
                  utility === 'electricity'
                    ? 'Biểu giá điện sinh hoạt 2026'
                    : 'Biểu giá nước sạch 2026'
                }
                maxLength={120}
                required
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tariff-valid-from">Hiệu lực từ ngày</FieldLabel>
                <DatePicker
                  id="tariff-valid-from"
                  value={validFrom}
                  disabled={lockedImmutableFields}
                  onChange={(next) => setValidFrom(next ?? '')}
                  placeholder="Chọn ngày bắt đầu"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="tariff-valid-to">Đến ngày (tùy chọn)</FieldLabel>
                <DatePicker
                  id="tariff-valid-to"
                  value={validTo ?? ''}
                  onChange={(next) => setValidTo(next || null)}
                  placeholder="Không giới hạn"
                  clearable
                />
              </Field>
            </div>

            {pricingMethod === 'fixed' ? (
              <Field>
                <FieldLabel htmlFor="tariff-fixed-price">
                  Đơn giá cố định (VNĐ / {unitLabel})
                </FieldLabel>
                <Input
                  id="tariff-fixed-price"
                  inputMode="numeric"
                  value={fixedPriceText}
                  disabled={lockedImmutableFields}
                  onChange={(event) => setFixedPriceText(event.target.value)}
                  placeholder="3500"
                  required
                />
                {hasFixedPrice && validFixedPrice && (
                  <FieldDescription>
                    {formatVnd(parsedFixedPrice)} / {unitLabel}
                    {fixedPriceWords ? ` (${fixedPriceWords})` : ''}
                  </FieldDescription>
                )}
              </Field>
            ) : (
              <div className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Cấu hình bậc thang ({unitLabel})
                  </span>
                  {!lockedImmutableFields && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={handleAddTierRow}
                    >
                      <Plus data-icon="inline-start" aria-hidden="true" />
                      Thêm bậc
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  {tierRows.map((row, idx) => {
                    const isLast = idx === tierRows.length - 1;
                    return (
                      <div
                        key={row.key}
                        className="grid grid-cols-12 items-center gap-2 text-xs"
                      >
                        <span className="col-span-2 font-medium text-muted-foreground tabular-nums">
                          Bậc {idx + 1}
                        </span>
                        <Input
                          aria-label={`Bậc ${idx + 1} từ sản lượng`}
                          value={row.fromQuantity}
                          disabled
                          className="col-span-3 h-8 tabular-nums"
                        />
                        <Input
                          aria-label={`Bậc ${idx + 1} đến sản lượng`}
                          value={row.toQuantity}
                          disabled={lockedImmutableFields || isLast}
                          placeholder={isLast ? '∞' : 'Đến'}
                          onChange={(e) =>
                            handleTierRowChange(idx, 'toQuantity', e.target.value)
                          }
                          className="col-span-3 h-8 tabular-nums"
                        />
                        <Input
                          aria-label={`Bậc ${idx + 1} đơn giá VNĐ`}
                          inputMode="numeric"
                          value={row.unitPriceVnd}
                          disabled={lockedImmutableFields}
                          placeholder="Đơn giá"
                          onChange={(e) =>
                            handleTierRowChange(idx, 'unitPriceVnd', e.target.value)
                          }
                          className="col-span-3 h-8 tabular-nums"
                        />
                        <div className="col-span-1 flex justify-end">
                          {!lockedImmutableFields && tierRows.length > 2 && (
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Xóa bậc ${idx + 1}`}
                              onClick={() => handleRemoveTierRow(idx)}
                            >
                              <Trash2 />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            isDisabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button type="submit" isDisabled={isSaving}>
            {isSaving && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {isEditMode ? 'Lưu thay đổi' : 'Tạo biểu giá'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
