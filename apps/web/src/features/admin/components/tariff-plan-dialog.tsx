import * as React from 'react';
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
  createTariffPlanApi,
  updateTariffPlanApi,
} from '@/features/admin/lib/settings-api';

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
          : '',
      );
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
      return;
    }

    setUtility('electricity');
    setPricingMethod('fixed');
    setName('');
    setValidFrom(getCurrentIsoDate());
    setValidTo(null);
    setFixedPriceText('3500');
  }, [open, editingPlan, presetVersionFromPlan]);

  const parsedFixedPrice = Number(fixedPriceText.replace(/[.,\s]/g, ''));
  const hasFixedPrice = fixedPriceText.trim() !== '';
  const validFixedPrice = Number.isSafeInteger(parsedFixedPrice) && parsedFixedPrice >= 0;
  const fixedPriceWords =
    hasFixedPrice && validFixedPrice ? formatVndInWords(parsedFixedPrice) : '';

  const unitLabel = utility === 'electricity' ? 'kWh' : 'm³';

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

    if (pricingMethod === 'fixed' && (!hasFixedPrice || !validFixedPrice)) {
      setFormError('Đơn giá cố định phải là số nguyên không âm.');
      return;
    }

    setIsSaving(true);
    try {
      if (isEditMode && editingPlan) {
        const tiersPayload =
          pricingMethod === 'fixed'
            ? [
                {
                  position: 1,
                  fromQuantity: 0,
                  toQuantity: null,
                  unitPriceVnd: parsedFixedPrice,
                },
              ]
            : editingPlan.tiers.length > 0
              ? editingPlan.tiers.map((t, index) => ({
                  position: index + 1,
                  fromQuantity: t.fromQuantity,
                  toQuantity: t.toQuantity,
                  unitPriceVnd: t.unitPriceVnd,
                }))
              : [
                  {
                    position: 1,
                    fromQuantity: 0,
                    toQuantity: null,
                    unitPriceVnd: utility === 'electricity' ? 3500 : 20000,
                  },
                ];

        const updated = await updateTariffPlanApi(editingPlan.id, {
          name: trimmedName,
          pricingMethod,
          validFrom,
          validTo,
          tiers: tiersPayload,
        });
        onSaved?.(updated, `Đã cập nhật biểu giá "${updated.name}".`, false);
        onOpenChange(false);
        return;
      }

      const initialTiers =
        pricingMethod === 'fixed'
          ? [
              {
                position: 1,
                fromQuantity: 0,
                toQuantity: null,
                unitPriceVnd: parsedFixedPrice,
              },
            ]
          : presetVersionFromPlan && presetVersionFromPlan.tiers.length > 0
            ? presetVersionFromPlan.tiers.map((t, index) => ({
                position: index + 1,
                fromQuantity: t.fromQuantity,
                toQuantity: t.toQuantity,
                unitPriceVnd: t.unitPriceVnd,
              }))
            : [
                {
                  position: 1,
                  fromQuantity: 0,
                  toQuantity: null,
                  unitPriceVnd: utility === 'electricity' ? 3500 : 20000,
                },
              ];

      const created = await createTariffPlanApi({
        utility,
        name: trimmedName,
        pricingMethod,
        validFrom,
        validTo,
        tiers: initialTiers,
      });

      onSaved?.(
        created,
        `Đã tạo biểu giá "${created.name}".`,
        created.pricingMethod === 'tiered',
      );
      onOpenChange(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Không lưu được biểu giá.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSaving) return;
        onOpenChange(nextOpen);
      }}
      className="max-w-lg"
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
                    if (!isEditMode && pricingMethod === 'fixed') {
                      setFixedPriceText(nextUtility === 'electricity' ? '3500' : '22000');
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

            {pricingMethod === 'fixed' && (
              <Field>
                <FieldLabel htmlFor="tariff-fixed-price">
                  Đơn giá cố định (VNĐ / {unitLabel})
                </FieldLabel>
                <Input
                  id="tariff-fixed-price"
                  inputMode="numeric"
                  value={fixedPriceText}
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
            {isEditMode
              ? 'Lưu thay đổi'
              : pricingMethod === 'tiered'
                ? 'Tạo & cấu hình bậc thang'
                : 'Tạo biểu giá'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
