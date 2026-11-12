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
  ServiceBillingBasis,
  ServiceSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  formatVnd,
  formatVndInWords,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';

interface ServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingService?: ServiceSampleItem | null;
  onSaved?: (service: ServiceSampleItem, message: string) => void;
}

export function ServiceDialog({
  open,
  onOpenChange,
  editingService = null,
  onSaved,
}: ServiceDialogProps) {
  const { createService, updateService } = useAdminSampleStore();

  const isEditMode = editingService !== null;

  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');
  const [billingBasis, setBillingBasis] =
    React.useState<ServiceBillingBasis>('per_room');
  const [active, setActive] = React.useState(true);
  const [initialRateText, setInitialRateText] = React.useState('');
  const [initialValidFrom, setInitialValidFrom] = React.useState(getCurrentIsoDate());
  const [initialValidTo, setInitialValidTo] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingService) {
      setCode(editingService.code);
      setName(editingService.name);
      setBillingBasis(editingService.billingBasis);
      setActive(editingService.active);
      setInitialRateText('');
      return;
    }

    setCode('');
    setName('');
    setBillingBasis('per_room');
    setActive(true);
    setInitialRateText('100000');
    setInitialValidFrom(getCurrentIsoDate());
    setInitialValidTo(null);
  }, [open, editingService]);

  const parsedInitRate = Number(initialRateText.replace(/[.,\s]/g, ''));
  const hasInitRateText = initialRateText.trim() !== '';
  const validInitRate = Number.isSafeInteger(parsedInitRate) && parsedInitRate >= 0;
  const initRateWords =
    hasInitRateText && validInitRate ? formatVndInWords(parsedInitRate) : '';

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (isEditMode && editingService) {
      const result = updateService(editingService.id, {
        code,
        name,
        billingBasis,
        active,
      });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      onSaved?.(
        result.data,
        `Đã cập nhật dịch vụ "${result.data.name}" (${result.data.code}).`,
      );
      onOpenChange(false);
      return;
    }

    if (hasInitRateText && !validInitRate) {
      setFormError('Đơn giá khởi tạo phải là số nguyên không âm (VNĐ).');
      return;
    }

    const result = createService({
      code,
      name,
      billingBasis,
      active,
      ...(hasInitRateText
        ? {
            initialRateVnd: parsedInitRate,
            initialValidFrom,
            initialValidTo,
          }
        : {}),
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    onSaved?.(
      result.data,
      `Đã tạo dịch vụ "${result.data.name}" (${result.data.code}).`,
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>
          {isEditMode ? `Sửa dịch vụ · ${editingService.code}` : 'Thêm dịch vụ mới'}
        </DialogTitle>
        <DialogDescription>
          Dịch vụ được tính theo phòng, nhân khẩu hoặc phương tiện; mức giá quản lý theo từng khoảng thời hiệu (B05).
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup className="gap-3.5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="svc-code">
                  Mã dịch vụ{' '}
                  <span className="text-[var(--status-overdue)]" aria-hidden="true">
                    *
                  </span>
                </FieldLabel>
                <Input
                  id="svc-code"
                  placeholder="Ví dụ: SVC_INTERNET"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="font-mono uppercase"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="svc-basis">Cách tính phí</FieldLabel>
                <NativeSelect
                  id="svc-basis"
                  value={billingBasis}
                  onChange={(e) =>
                    setBillingBasis(e.target.value as ServiceBillingBasis)
                  }
                >
                  <option value="per_room">Theo phòng</option>
                  <option value="per_resident">Theo nhân khẩu</option>
                  <option value="per_vehicle">Theo phương tiện</option>
                </NativeSelect>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="svc-name">
                Tên dịch vụ{' '}
                <span className="text-[var(--status-overdue)]" aria-hidden="true">
                  *
                </span>
              </FieldLabel>
              <Input
                id="svc-name"
                placeholder="Ví dụ: Internet cáp quang tòa nhà"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="items-start rounded-md border border-border px-3 py-2.5"
            >
              <input
                id="svc-active"
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
              />
              <FieldContent>
                <FieldLabel htmlFor="svc-active" className="cursor-pointer">
                  Đang cung cấp (cho phép gắn vào hợp đồng mới)
                </FieldLabel>
              </FieldContent>
            </Field>

            {!isEditMode && (
              <>
                <FieldSeparator>Mức giá áp dụng ban đầu (tùy chọn)</FieldSeparator>

                <Field>
                  <FieldLabel htmlFor="svc-init-rate">Đơn giá (VNĐ)</FieldLabel>
                  <Input
                    id="svc-init-rate"
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Ví dụ: 100000"
                    value={initialRateText}
                    onChange={(e) => setInitialRateText(e.target.value)}
                    className="tabular-nums"
                  />
                  {hasInitRateText && validInitRate && (
                    <FieldDescription className="space-y-0.5 tabular-nums">
                      <span className="block font-medium text-foreground">
                        {formatVnd(parsedInitRate)}
                      </span>
                      {initRateWords && (
                        <span className="block text-muted-foreground">
                          Bằng chữ: {initRateWords}
                        </span>
                      )}
                    </FieldDescription>
                  )}
                </Field>

                {hasInitRateText && (
                  <div className="grid items-start gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="svc-init-from">Hiệu lực từ ngày</FieldLabel>
                      <DatePicker
                        id="svc-init-from"
                        value={initialValidFrom}
                        onChange={(next) => {
                          if (next) setInitialValidFrom(next);
                        }}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="svc-init-to">Đến ngày (tùy chọn)</FieldLabel>
                      <DatePicker
                        id="svc-init-to"
                        value={initialValidTo}
                        placeholder="Không giới hạn"
                        clearable
                        onChange={setInitialValidTo}
                      />
                    </Field>
                  </div>
                )}
              </>
            )}
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter className="border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button type="submit">{isEditMode ? 'Lưu dịch vụ' : 'Tạo dịch vụ'}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

