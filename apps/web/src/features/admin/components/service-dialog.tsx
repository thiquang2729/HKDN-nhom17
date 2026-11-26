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
import { Switch } from '@/components/ui/switch';
import {
  formatVnd,
  formatVndInWords,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';
import {
  type ApiServiceBillingBasis,
  type ApiServiceItem,
  createServiceApi,
  updateServiceApi,
} from '@/features/admin/lib/settings-api';

interface ServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingService?: ApiServiceItem | null;
  onSaved?: (service: ApiServiceItem, message: string) => void;
}

export function ServiceDialog({
  open,
  onOpenChange,
  editingService = null,
  onSaved,
}: ServiceDialogProps) {
  const isEditMode = editingService !== null;

  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');
  const [billingBasis, setBillingBasis] =
    React.useState<ApiServiceBillingBasis>('per_room');
  const [active, setActive] = React.useState(true);
  const [initialRateText, setInitialRateText] = React.useState('100000');
  const [initialValidFrom, setInitialValidFrom] = React.useState(getCurrentIsoDate());
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingService) {
      setCode(editingService.code);
      setName(editingService.name);
      setBillingBasis(editingService.billingBasis);
      setActive(editingService.active);
      return;
    }

    setCode('');
    setName('');
    setBillingBasis('per_room');
    setActive(true);
    setInitialRateText('100000');
    setInitialValidFrom(getCurrentIsoDate());
  }, [open, editingService]);

  const parsedInitRate = Number(initialRateText.replace(/[.,\s]/g, ''));
  const hasInitRateText = initialRateText.trim() !== '';
  const validInitRate = Number.isSafeInteger(parsedInitRate) && parsedInitRate >= 0;
  const initRateWords =
    hasInitRateText && validInitRate ? formatVndInWords(parsedInitRate) : '';

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setFormError(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError('Tên dịch vụ cần ít nhất 2 ký tự.');
      return;
    }

    setIsSaving(true);
    try {
      if (isEditMode && editingService) {
        const basisLocked = editingService.rates.some((r) => r.usedOnIssuedInvoice);
        const updated = await updateServiceApi(
          editingService.id,
          {
            name: trimmedName,
            ...(basisLocked ? {} : { billingBasis }),
            active,
          },
          editingService.etag,
        );
        onSaved?.(updated, `Đã cập nhật dịch vụ "${updated.name}".`);
        onOpenChange(false);
        return;
      }

      const trimmedCode = code.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{2,40}$/.test(trimmedCode)) {
        setFormError('Mã dịch vụ từ 2–40 ký tự, chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.');
        setIsSaving(false);
        return;
      }
      if (!hasInitRateText || !validInitRate) {
        setFormError('Đơn giá khởi tạo phải là số nguyên không âm.');
        setIsSaving(false);
        return;
      }
      if (!initialValidFrom) {
        setFormError('Vui lòng chọn ngày bắt đầu hiệu lực.');
        setIsSaving(false);
        return;
      }

      const created = await createServiceApi({
        code: trimmedCode,
        name: trimmedName,
        billingBasis,
        initialRateVnd: parsedInitRate,
        validFrom: initialValidFrom,
      });
      onSaved?.(created, `Đã thêm dịch vụ "${created.name}".`);
      onOpenChange(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Không lưu được thông tin dịch vụ.',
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
          {isEditMode ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới'}
        </DialogTitle>
        <DialogDescription>
          Quản lý danh mục dịch vụ áp dụng trên hợp đồng và hóa đơn hàng tháng.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="service-code">Mã dịch vụ</FieldLabel>
                <Input
                  id="service-code"
                  value={code}
                  disabled={isEditMode}
                  readOnly={isEditMode}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  placeholder="WIFI, PARKING, TRASH"
                  maxLength={40}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="service-basis">Đơn vị tính</FieldLabel>
                <Select
                  value={billingBasis}
                  disabled={Boolean(
                    editingService?.rates.some((r) => r.usedOnIssuedInvoice),
                  )}
                  onValueChange={(value) =>
                    setBillingBasis(value as ApiServiceBillingBasis)
                  }
                >
                  <SelectTrigger id="service-basis" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="per_room">Theo phòng</SelectItem>
                    <SelectItem value="per_resident">Theo nhân khẩu</SelectItem>
                    <SelectItem value="per_vehicle">Theo phương tiện</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="service-name">Tên dịch vụ</FieldLabel>
              <Input
                id="service-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Internet cáp quang, Gửi xe máy..."
                maxLength={120}
                required
              />
            </Field>

            {isEditMode ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-medium text-foreground">Đang cung cấp</p>
                  <p className="text-xs text-muted-foreground">
                    Tạm ngừng sẽ ẩn dịch vụ khỏi danh sách đăng ký mới.
                  </p>
                </div>
                <Switch
                  checked={active}
                  onCheckedChange={setActive}
                  aria-label="Trạng thái cung cấp dịch vụ"
                />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="service-init-rate">Đơn giá ban đầu (VNĐ)</FieldLabel>
                  <Input
                    id="service-init-rate"
                    inputMode="numeric"
                    value={initialRateText}
                    onChange={(event) => setInitialRateText(event.target.value)}
                    placeholder="100000"
                    required
                  />
                  {hasInitRateText && validInitRate && (
                    <FieldDescription>
                      {formatVnd(parsedInitRate)}
                      {initRateWords ? ` (${initRateWords})` : ''}
                    </FieldDescription>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="service-valid-from">Hiệu lực từ ngày</FieldLabel>
                  <DatePicker
                    id="service-valid-from"
                    value={initialValidFrom}
                    onChange={(next) => setInitialValidFrom(next ?? '')}
                    placeholder="Chọn ngày bắt đầu"
                  />
                </Field>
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
            {isEditMode ? 'Lưu thay đổi' : 'Thêm dịch vụ'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
