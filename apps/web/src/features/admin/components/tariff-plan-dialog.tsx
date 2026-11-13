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
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import type {
  PricingMethod,
  TariffPlanSampleItem,
  UtilityKind,
} from '@/features/admin/data/sample-portal-data';
import {
  addOneDayIsoDate,
  formatVnd,
  formatVndInWords,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';

export interface TariffPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingPlan?: TariffPlanSampleItem | null;
  presetVersionFromPlan?: TariffPlanSampleItem | null;
  onSaved?: (plan: TariffPlanSampleItem, message: string, shouldOpenTiers: boolean) => void;
}

export function TariffPlanDialog({
  open,
  onOpenChange,
  editingPlan = null,
  presetVersionFromPlan = null,
  onSaved,
}: TariffPlanDialogProps) {
  const { createTariffPlan, updateTariffPlan } = useAdminSampleStore();

  const isEditMode = editingPlan !== null;

  const [utility, setUtility] = React.useState<UtilityKind>('electricity');
  const [pricingMethod, setPricingMethod] = React.useState<PricingMethod>('fixed');
  const [name, setName] = React.useState('');
  const [validFrom, setValidFrom] = React.useState(getCurrentIsoDate());
  const [validTo, setValidTo] = React.useState<string | null>(null);
  const [fixedPriceText, setFixedPriceText] = React.useState('3500');
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingPlan) {
      setUtility(editingPlan.utility);
      setPricingMethod(editingPlan.pricingMethod);
      setName(editingPlan.name);
      setValidFrom(editingPlan.validFrom);
      setValidTo(editingPlan.validTo);
      setFixedPriceText('');
      return;
    }

    if (presetVersionFromPlan) {
      const nextStart = presetVersionFromPlan.validTo
        ? addOneDayIsoDate(presetVersionFromPlan.validTo)
        : getCurrentIsoDate();
      setUtility(presetVersionFromPlan.utility);
      setPricingMethod(presetVersionFromPlan.pricingMethod);
      setName(`${presetVersionFromPlan.name} (phiên bản mới)`);
      setValidFrom(nextStart);
      setValidTo(null);
      setFixedPriceText(
        presetVersionFromPlan.utility === 'electricity' ? '3500' : '22000',
      );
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
  const validFixedPrice =
    Number.isSafeInteger(parsedFixedPrice) && parsedFixedPrice >= 0;
  const fixedPriceWords =
    validFixedPrice && fixedPriceText.trim() !== ''
      ? formatVndInWords(parsedFixedPrice)
      : '';
  const unitLabel = utility === 'electricity' ? 'kWh' : 'm³';

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (isEditMode && editingPlan) {
      const result = updateTariffPlan(editingPlan.id, {
        name,
        validFrom,
        validTo,
      });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      onSaved?.(
        result.data,
        `Đã cập nhật biểu giá "${result.data.name}".`,
        false,
      );
      onOpenChange(false);
      return;
    }

    if (
      pricingMethod === 'fixed' &&
      (fixedPriceText.trim() === '' || !validFixedPrice)
    ) {
      setFormError('Vui lòng nhập đơn giá cố định hợp lệ (số nguyên >= 0 VNĐ).');
      return;
    }

    const result = createTariffPlan({
      utility,
      name,
      pricingMethod,
      validFrom,
      validTo,
      ...(pricingMethod === 'fixed' ? { fixedUnitPriceVnd: parsedFixedPrice } : {}),
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onSaved?.(
      result.data,
      `Đã tạo biểu giá "${result.data.name}" (${result.data.pricingMethod === 'fixed' ? 'cố định' : 'bậc thang'}).`,
      result.data.pricingMethod === 'tiered',
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>
          {isEditMode
            ? `Sửa biểu giá · ${editingPlan.name}`
            : presetVersionFromPlan
              ? 'Tạo phiên bản thời hiệu biểu giá mới'
              : 'Tạo biểu giá điện / nước mới'}
        </DialogTitle>
        <DialogDescription>
          Khoảng thời hiệu cùng loại điện/nước không được chồng nhau; biểu giá đã lên hóa đơn phát hành không thể sửa trực tiếp (FR.09.3.1).
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup className="gap-3.5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tp-utility">Loại tiện ích</FieldLabel>
                <NativeSelect
                  id="tp-utility"
                  value={utility}
                  disabled={isEditMode}
                  onChange={(e) => {
                    const next = e.target.value as UtilityKind;
                    setUtility(next);
                    if (!isEditMode && !presetVersionFromPlan) {
                      setFixedPriceText(next === 'electricity' ? '3500' : '22000');
                    }
                  }}
                >
                  <option value="electricity">Điện (kWh)</option>
                  <option value="water">Nước (m³)</option>
                </NativeSelect>
              </Field>

              <Field>
                <FieldLabel htmlFor="tp-method">Phương pháp tính</FieldLabel>
                <NativeSelect
                  id="tp-method"
                  value={pricingMethod}
                  disabled={isEditMode}
                  onChange={(e) => setPricingMethod(e.target.value as PricingMethod)}
                >
                  <option value="fixed">Đơn giá cố định [0, ∞)</option>
                  <option value="tiered">Đơn giá bậc thang</option>
                </NativeSelect>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="tp-name">
                Tên biểu giá{' '}
                <span className="text-[var(--status-overdue)]" aria-hidden="true">
                  *
                </span>
              </FieldLabel>
              <Input
                id="tp-name"
                placeholder="Biểu giá điện sinh hoạt 2027"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>

            <FieldSeparator>Khoảng thời hiệu áp dụng</FieldSeparator>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tp-valid-from">
                  Hiệu lực từ ngày{' '}
                  <span className="text-[var(--status-overdue)]" aria-hidden="true">
                    *
                  </span>
                </FieldLabel>
                <DatePicker
                  id="tp-valid-from"
                  value={validFrom}
                  onChange={(next) => {
                    if (next) setValidFrom(next);
                  }}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="tp-valid-to">
                  Đến ngày{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    (để trống = vô thời hạn)
                  </span>
                </FieldLabel>
                <DatePicker
                  id="tp-valid-to"
                  value={validTo}
                  placeholder="Không giới hạn"
                  clearable
                  onChange={setValidTo}
                />
              </Field>
            </div>

            {!isEditMode && pricingMethod === 'fixed' && (
              <Field>
                <FieldLabel htmlFor="tp-fixed-price">
                  Đơn giá cố định (VNĐ / {unitLabel}){' '}
                  <span className="text-[var(--status-overdue)]" aria-hidden="true">
                    *
                  </span>
                </FieldLabel>
                <Input
                  id="tp-fixed-price"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="3500"
                  value={fixedPriceText}
                  onChange={(e) => setFixedPriceText(e.target.value)}
                  className="tabular-nums"
                />
                {validFixedPrice && fixedPriceText.trim() !== '' && (
                  <FieldDescription className="space-y-0.5 tabular-nums">
                    <span className="block font-medium text-foreground">
                      {formatVnd(parsedFixedPrice)} / {unitLabel}
                    </span>
                    {fixedPriceWords && (
                      <span className="block text-muted-foreground">
                        Bằng chữ: {fixedPriceWords}
                      </span>
                    )}
                  </FieldDescription>
                )}
              </Field>
            )}

            {!isEditMode && pricingMethod === 'tiered' && (
              <Field>
                <FieldContent>
                  <FieldDescription>
                    Sau khi tạo biểu giá bậc thang, hệ thống sẽ mở danh sách bậc để bạn cấu hình các dải sản lượng liên tục từ 0 đến ∞ (không chồng chéo).
                  </FieldDescription>
                </FieldContent>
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
            {isEditMode ? 'Lưu thay đổi' : 'Tạo biểu giá'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

