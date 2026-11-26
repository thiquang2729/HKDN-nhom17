import * as React from 'react';
import {
  AlertCircle,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  DropdownMenu,
  DropdownMenuItem,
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
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import {
  addOneDayIsoDate,
  formatIsoDateToDisplay,
  formatVnd,
  formatVndInWords,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';
import {
  type ApiServiceBillingBasis,
  type ApiServiceItem,
  type ApiServiceRate,
  createServiceRateApi,
  deleteServiceRateApi,
  updateServiceRateApi,
} from '@/features/admin/lib/settings-api';

interface ServiceRatesSheetProps {
  service: ApiServiceItem | null;
  open: boolean;
  canManage: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}

const BASIS_LABELS: Record<ApiServiceBillingBasis, string> = {
  per_room: 'Theo phòng',
  per_resident: 'Theo nhân khẩu',
  per_vehicle: 'Theo phương tiện',
};

export function ServiceRatesSheet({
  service,
  open,
  canManage,
  onOpenChange,
  onChanged,
}: ServiceRatesSheetProps) {
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingRate, setEditingRate] = React.useState<ApiServiceRate | null>(null);
  const [validFrom, setValidFrom] = React.useState(getCurrentIsoDate());
  const [validTo, setValidTo] = React.useState<string | null>(null);
  const [amountText, setAmountText] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const rates = React.useMemo(() => {
    if (!service) return [];
    return [...service.rates].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  }, [service]);

  React.useEffect(() => {
    if (!open) {
      setFormOpen(false);
      setEditingRate(null);
      setErrorMsg(null);
    }
  }, [open]);

  if (!service) return null;

  const todayIso = getCurrentIsoDate();
  const parsedAmount = Number(amountText.replace(/[.,\s]/g, ''));
  const hasAmount = amountText.trim() !== '';
  const validAmount = Number.isSafeInteger(parsedAmount) && parsedAmount >= 0;
  const amountWords = hasAmount && validAmount ? formatVndInWords(parsedAmount) : '';

  const openCreateForm = () => {
    const latest = rates[0];
    const nextStart = latest
      ? latest.validTo
        ? addOneDayIsoDate(latest.validTo)
        : addOneDayIsoDate(
            latest.validFrom > todayIso ? latest.validFrom : todayIso,
          )
      : todayIso;
    setEditingRate(null);
    setValidFrom(nextStart);
    setValidTo(null);
    setAmountText(latest ? String(latest.amountVnd) : '100000');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEditForm = (rate: ApiServiceRate) => {
    if (rate.usedOnIssuedInvoice || !canManage) return;
    setEditingRate(rate);
    setValidFrom(rate.validFrom);
    setValidTo(rate.validTo);
    setAmountText(String(rate.amountVnd));
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmitRate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setErrorMsg(null);

    if (!validFrom) {
      setErrorMsg('Vui lòng chọn ngày bắt đầu hiệu lực.');
      return;
    }
    if (validTo && validTo < validFrom) {
      setErrorMsg('Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }
    if (!hasAmount || !validAmount) {
      setErrorMsg('Đơn giá phải là số nguyên không âm.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingRate) {
        await updateServiceRateApi(
          service.id,
          editingRate.id,
          {
            validFrom,
            validTo,
            amountVnd: parsedAmount,
          },
          editingRate.etag,
        );
        toast.add({
          type: 'success',
          title: 'Đã cập nhật mức giá dịch vụ',
          description: service.name,
        });
      } else {
        await createServiceRateApi(service.id, {
          validFrom,
          validTo,
          amountVnd: parsedAmount,
        });
        toast.add({
          type: 'success',
          title: 'Đã thêm mức giá mới',
          description: service.name,
        });
      }
      setFormOpen(false);
      setEditingRate(null);
      onChanged();
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Không lưu được mức giá dịch vụ.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRate = async (rate: ApiServiceRate) => {
    if (rate.usedOnIssuedInvoice || !canManage || deletingId) return;
    setDeletingId(rate.id);
    try {
      await deleteServiceRateApi(service.id, rate.id, rate.etag);
      toast.add({
        type: 'info',
        title: 'Đã xóa mức giá dịch vụ',
        description: service.name,
      });
      onChanged();
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể xóa mức giá',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{service.code}</Badge>
            <Badge variant="secondary">{BASIS_LABELS[service.billingBasis]}</Badge>
          </div>
          <SheetTitle className="mt-1">{service.name}</SheetTitle>
          <SheetDescription>
            Lịch sử đơn giá theo thời hiệu. Mức giá đã lập hóa đơn sẽ được khóa tự động.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-foreground">
              Các mức giá ({rates.length})
            </p>
            {canManage && !formOpen && (
              <Button type="button" size="sm" variant="outline" onClick={openCreateForm}>
                <Plus data-icon="inline-start" aria-hidden="true" />
                Thêm mức giá
              </Button>
            )}
          </div>

          {formOpen && (
            <form
              onSubmit={handleSubmitRate}
              className="space-y-4 rounded-xl border border-border bg-muted/20 p-4"
            >
              <p className="text-sm font-semibold text-foreground">
                {editingRate ? 'Chỉnh sửa mức giá' : 'Thêm mức giá theo thời hiệu mới'}
              </p>

              <FieldSet>
                <FieldGroup>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="rate-valid-from">Hiệu lực từ</FieldLabel>
                      <DatePicker
                        id="rate-valid-from"
                        value={validFrom}
                        onChange={(next) => setValidFrom(next ?? '')}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="rate-valid-to">Đến ngày (tùy chọn)</FieldLabel>
                      <DatePicker
                        id="rate-valid-to"
                        value={validTo ?? ''}
                        onChange={(next) => setValidTo(next || null)}
                        placeholder="Không giới hạn"
                        clearable
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel htmlFor="rate-amount">Đơn giá (VNĐ)</FieldLabel>
                    <Input
                      id="rate-amount"
                      inputMode="numeric"
                      value={amountText}
                      onChange={(event) => setAmountText(event.target.value)}
                      required
                    />
                    {hasAmount && validAmount && (
                      <FieldDescription>
                        {formatVnd(parsedAmount)}
                        {amountWords ? ` (${amountWords})` : ''}
                      </FieldDescription>
                    )}
                  </Field>
                </FieldGroup>
              </FieldSet>

              {errorMsg && (
                <Alert variant="destructive">
                  <AlertCircle aria-hidden="true" />
                  <AlertDescription>{errorMsg}</AlertDescription>
                </Alert>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isDisabled={isSaving}
                  onClick={() => {
                    setFormOpen(false);
                    setEditingRate(null);
                    setErrorMsg(null);
                  }}
                >
                  Hủy
                </Button>
                <Button type="submit" size="sm" isDisabled={isSaving}>
                  {isSaving && <Spinner data-icon="inline-start" aria-hidden="true" />}
                  {editingRate ? 'Lưu mức giá' : 'Thêm mức giá'}
                </Button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Thời hiệu</TableHead>
                  <TableHead className="text-right">Đơn giá</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  {canManage && <TableHead className="w-10 text-right" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rates.map((rate) => {
                  const isFuture = rate.validFrom > todayIso;
                  const isExpired = rate.validTo !== null && rate.validTo < todayIso;
                  const tone = isFuture
                    ? 'reserved'
                    : isExpired
                      ? 'neutral'
                      : 'occupied';
                  const label = isFuture
                    ? 'Sắp áp dụng'
                    : isExpired
                      ? 'Hết hiệu lực'
                      : 'Đang áp dụng';

                  return (
                    <TableRow key={rate.id}>
                      <TableCell className="tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span>
                            {formatIsoDateToDisplay(rate.validFrom)} →{' '}
                            {rate.validTo ? formatIsoDateToDisplay(rate.validTo) : '∞'}
                          </span>
                          {rate.usedOnIssuedInvoice && (
                            <Lock
                              className="size-3.5 text-muted-foreground"
                              aria-label="Đã dùng trên hóa đơn"
                            />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatVnd(rate.amountVnd)}
                      </TableCell>
                      <TableCell>
                        <StatusIndicator label={label} tone={tone} />
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          {rate.usedOnIssuedInvoice ? (
                            <span className="text-xs text-muted-foreground">Đã khóa</span>
                          ) : (
                            <DropdownMenuTrigger>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                isDisabled={deletingId === rate.id}
                                aria-label="Thao tác mức giá"
                              >
                                {deletingId === rate.id ? (
                                  <Spinner aria-hidden="true" />
                                ) : (
                                  <MoreHorizontal aria-hidden="true" />
                                )}
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuItem onAction={() => openEditForm(rate)}>
                                  <Pencil aria-hidden="true" />
                                  Chỉnh sửa
                                </DropdownMenuItem>
                                {rates.length > 1 && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onAction={() => void handleDeleteRate(rate)}
                                    >
                                      <Trash2 aria-hidden="true" />
                                      Xóa mức giá
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenu>
                            </DropdownMenuTrigger>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {errorMsg && !formOpen && <FieldError>{errorMsg}</FieldError>}
        </div>

        <SheetFooter className="border-t border-border pt-4">
          <div className="flex w-full justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Đóng
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
