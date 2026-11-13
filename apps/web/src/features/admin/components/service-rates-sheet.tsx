import * as React from 'react';
import { Lock, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import type {
  ServiceBillingBasis,
  ServiceRateSampleItem,
  ServiceSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  addOneDayIsoDate,
  formatIsoDateToDisplay,
  formatVnd,
  formatVndInWords,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';

interface ServiceRatesSheetProps {
  service: ServiceSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const BASIS_LABELS: Record<ServiceBillingBasis, string> = {
  per_room: 'Theo phòng',
  per_resident: 'Theo nhân khẩu',
  per_vehicle: 'Theo phương tiện',
};

export function ServiceRatesSheet({
  service,
  open,
  onOpenChange,
}: ServiceRatesSheetProps) {
  const {
    serviceRates,
    createServiceRate,
    updateServiceRate,
    deleteServiceRate,
  } = useAdminSampleStore();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingRate, setEditingRate] = React.useState<ServiceRateSampleItem | null>(
    null,
  );
  const [validFrom, setValidFrom] = React.useState(getCurrentIsoDate());
  const [validTo, setValidTo] = React.useState<string | null>(null);
  const [amountText, setAmountText] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  React.useEffect(() => { if (!feedback) return; const timer = window.setTimeout(() => setFeedback(null), 3000); return () => window.clearTimeout(timer); }, [feedback]);

  const rates = React.useMemo(() => {
    if (!service) return [];
    return serviceRates
      .filter((r) => r.serviceId === service.id)
      .sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  }, [serviceRates, service]);

  React.useEffect(() => {
    if (!open) {
      setFormOpen(false);
      setEditingRate(null);
      setErrorMsg(null);
      setFeedback(null);
    }
  }, [open, service?.id]);

  if (!service) {
    return null;
  }

  const openAddForm = (baseRate?: ServiceRateSampleItem) => {
    setErrorMsg(null);
    setEditingRate(null);
    const referenceRate = baseRate ?? rates[0];
    const suggestedFrom = referenceRate?.validTo
      ? addOneDayIsoDate(referenceRate.validTo)
      : getCurrentIsoDate();
    setValidFrom(suggestedFrom);
    setValidTo(null);
    setAmountText(referenceRate ? String(referenceRate.amountVnd) : '100000');
    setFormOpen(true);
  };

  const openEditForm = (rate: ServiceRateSampleItem) => {
    setErrorMsg(null);
    setEditingRate(rate);
    setValidFrom(rate.validFrom);
    setValidTo(rate.validTo);
    setAmountText(String(rate.amountVnd));
    setFormOpen(true);
  };

  const handleDeleteRate = (rate: ServiceRateSampleItem) => {
    setErrorMsg(null);
    const result = deleteServiceRate(rate.id);
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setFeedback(
      `Đã xóa mức giá hiệu lực ${formatIsoDateToDisplay(rate.validFrom)} – ${formatIsoDateToDisplay(rate.validTo)}.`,
    );
    if (editingRate?.id === rate.id) {
      setFormOpen(false);
      setEditingRate(null);
    }
  };

  const parsedAmount = Number(amountText.replace(/[.,\s]/g, ''));
  const validAmount = Number.isSafeInteger(parsedAmount) && parsedAmount >= 0;
  const amountWords =
    validAmount && amountText.trim() !== '' ? formatVndInWords(parsedAmount) : '';

  const handleSaveRate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!validAmount || amountText.trim() === '') {
      setErrorMsg('Vui lòng nhập đơn giá hợp lệ (số nguyên >= 0 VNĐ).');
      return;
    }

    if (editingRate) {
      const result = updateServiceRate(editingRate.id, {
        validFrom,
        validTo,
        amountVnd: parsedAmount,
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setFeedback(`Đã cập nhật mức giá ${formatVnd(result.data.amountVnd)}.`);
      setFormOpen(false);
      setEditingRate(null);
      return;
    }

    const result = createServiceRate({
      serviceId: service.id,
      validFrom,
      validTo,
      amountVnd: parsedAmount,
    });
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setFeedback(`Đã thêm mức giá mới ${formatVnd(result.data.amountVnd)}.`);
    setFormOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto bg-card sm:max-w-2xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <SheetTitle className="text-base">{service.name}</SheetTitle>
            <StatusIndicator
              label={service.active ? 'Đang cung cấp' : 'Tạm ngừng'}
              tone={service.active ? 'occupied' : 'neutral'}
            />
          </div>
          <SheetDescription>
            Mã <span className="font-mono">{service.code}</span> ·{' '}
            {BASIS_LABELS[service.billingBasis]} · Mức giá không được chồng khoảng thời hiệu và giá đã dùng trên hóa đơn là bất biến.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-4 pb-4">
          {feedback && (
            <p
              role="status"
              className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-foreground"
            >
              {feedback}
            </p>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Lịch sử & thời hiệu mức giá ({rates.length})
              </h3>
              {!formOpen && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => openAddForm()}
                >
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Thêm mức giá mới
                </Button>
              )}
            </div>

            {rates.length === 0 ? (
              <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">
                Dịch vụ này chưa có mức giá theo thời hiệu.
              </p>
            ) : (
              <Table aria-label="Bảng mức giá dịch vụ theo thời hiệu">
                <TableHeader>
                  <TableRow>
                    <TableHead>Hiệu lực từ</TableHead>
                    <TableHead>Đến ngày</TableHead>
                    <TableHead className="text-right">Đơn giá</TableHead>
                    <TableHead>Trạng thái dùng</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rates.map((rate) => (
                    <TableRow key={rate.id}>
                      <TableCell className="tabular-nums">
                        {formatIsoDateToDisplay(rate.validFrom)}
                      </TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {formatIsoDateToDisplay(rate.validTo)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground tabular-nums">
                        {formatVnd(rate.amountVnd)}
                      </TableCell>
                      <TableCell>
                        <StatusIndicator
                          label={
                            rate.usedOnIssuedInvoice
                              ? 'Đã lên hóa đơn · Bất biến'
                              : 'Chưa dùng'
                          }
                          tone={rate.usedOnIssuedInvoice ? 'occupied' : 'neutral'}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenuTrigger>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Thao tác mức giá ${rate.validFrom}`}
                          >
                            <MoreHorizontal />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>
                                {formatVnd(rate.amountVnd)}
                              </DropdownMenuLabel>
                              <DropdownMenuItem
                                textValue="Tạo phiên bản tiếp theo"
                                onAction={() => openAddForm(rate)}
                              >
                                <Plus />
                                Tạo phiên bản thời hiệu mới
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                textValue="Sửa mức giá"
                                isDisabled={rate.usedOnIssuedInvoice}
                                onAction={() => openEditForm(rate)}
                              >
                                {rate.usedOnIssuedInvoice ? <Lock /> : <Pencil />}
                                {rate.usedOnIssuedInvoice
                                  ? 'Đã lên HĐ (bất biến)'
                                  : 'Sửa mức giá'}
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                textValue="Xóa mức giá"
                                variant="destructive"
                                isDisabled={rate.usedOnIssuedInvoice}
                                onAction={() => handleDeleteRate(rate)}
                              >
                                <Trash2 />
                                Xóa mức giá
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenu>
                        </DropdownMenuTrigger>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {formOpen && (
            <form
              onSubmit={handleSaveRate}
              className="space-y-4 rounded-lg border border-border bg-muted/20 p-4"
            >
              <div className="text-sm font-semibold text-foreground">
                {editingRate ? 'Điều chỉnh mức giá chưa sử dụng' : 'Thêm mức giá theo thời hiệu mới'}
              </div>
              <FieldSet>
                <FieldGroup className="gap-3">
                  <div className="grid items-start gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="sr-from">Hiệu lực từ ngày *</FieldLabel>
                      <DatePicker
                        id="sr-from"
                        value={validFrom}
                        onChange={(next) => {
                          if (next) setValidFrom(next);
                        }}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="sr-to">Đến ngày (tùy chọn)</FieldLabel>
                      <DatePicker
                        id="sr-to"
                        value={validTo}
                        placeholder="Không giới hạn"
                        clearable
                        onChange={setValidTo}
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel htmlFor="sr-amount">Đơn giá (VNĐ) *</FieldLabel>
                    <Input
                      id="sr-amount"
                      type="number"
                      min="0"
                      step="1000"
                      placeholder="100000"
                      value={amountText}
                      onChange={(e) => setAmountText(e.target.value)}
                      className="bg-card tabular-nums"
                    />
                    {validAmount && amountText.trim() !== '' && (
                      <FieldDescription className="space-y-0.5 tabular-nums">
                        <span className="block font-medium text-foreground">
                          {formatVnd(parsedAmount)}
                        </span>
                        {amountWords && (
                          <span className="block text-muted-foreground">
                            Bằng chữ: {amountWords}
                          </span>
                        )}
                      </FieldDescription>
                    )}
                  </Field>
                </FieldGroup>
              </FieldSet>

              {errorMsg && <FieldError>{errorMsg}</FieldError>}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingRate(null);
                    setErrorMsg(null);
                  }}
                >
                  Hủy
                </Button>
                <Button type="submit" size="sm">
                  {editingRate ? 'Lưu mức giá' : 'Thêm mức giá'}
                </Button>
              </div>
            </form>
          )}

          {!formOpen && errorMsg && <FieldError>{errorMsg}</FieldError>}
        </div>

        <SheetFooter className="border-t border-border bg-card px-4 py-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

