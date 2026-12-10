import * as React from 'react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { addOneDayIsoDate, getCurrentIsoDate } from '@/features/admin/lib/format';
import {
  createServiceRateApi,
  updateServiceRateApi,
  type ApiServiceItem,
} from '@/features/admin/lib/settings-api';

interface ServiceRatesSheetProps {
  service: ApiServiceItem;
  onClose: () => void;
  onChanged: () => void;
}

export function ServiceRatesSheet({ service, onClose, onChanged }: ServiceRatesSheetProps) {
  const today = getCurrentIsoDate();
  const rates = [...service.rates].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  const latest = rates[0];
  const current = rates.find(
    (rate) => rate.validFrom <= today && (!rate.validTo || rate.validTo >= today),
  );
  const editableRate = current && !current.usedOnIssuedInvoice ? current : null;
  const minimumDate = latest
    ? addOneDayIsoDate(latest.validTo ?? latest.validFrom)
    : today;
  const defaultDate = minimumDate > today ? minimumDate : today;
  const [amountText, setAmountText] = React.useState(
    String((current ?? latest)?.amountVnd ?? ''),
  );
  const [validFrom, setValidFrom] = React.useState<string | null>(defaultDate);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const amount = amountText.replace(/[.,\s]/g, '');
    const amountVnd = Number(amount);
    if (!/^\d+$/.test(amount) || !Number.isSafeInteger(amountVnd)) {
      setError('Nhập đơn giá hợp lệ.');
      return;
    }
    if (!editableRate && (!validFrom || validFrom < defaultDate)) {
      setError('Chọn ngày áp dụng hợp lệ.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      if (editableRate) {
        await updateServiceRateApi(
          service.id,
          editableRate.id,
          { amountVnd },
          editableRate.etag,
        );
      } else if (validFrom) {
        await createServiceRateApi(service.id, { amountVnd, validFrom, validTo: null });
      }
      toast.add({ type: 'success', title: 'Đã lưu đơn giá' });
      onChanged();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được đơn giá.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => { if (!open && !saving) onClose() }}
      isDismissable={!saving}
      showCloseButton={!saving}
      className="max-w-sm"
    >
      <DialogHeader>
        <DialogTitle>{service.name}</DialogTitle>
      </DialogHeader>
      <form onSubmit={save} className="space-y-4">
        <Field>
          <FieldLabel htmlFor="service-price">Đơn giá (đ)</FieldLabel>
          <Input
            id="service-price"
            inputMode="numeric"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            disabled={saving}
            required
          />
        </Field>
        {!editableRate && (
          <Field>
            <FieldLabel htmlFor="service-price-start">Ngày áp dụng</FieldLabel>
            <DatePicker id="service-price-start" value={validFrom} onChange={setValidFrom} />
          </Field>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} isDisabled={saving}>Hủy</Button>
          <Button type="submit" isDisabled={saving}>{saving ? 'Đang lưu…' : 'Lưu giá'}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
