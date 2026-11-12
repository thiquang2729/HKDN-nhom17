import * as React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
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
  FieldTitle,
} from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import { SAMPLE_BILLING_PERIODS } from '@/features/admin/data/sample-portal-data';
import { formatNumber, formatVnd } from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

interface InvoiceBatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  onIssued?: (message: string) => void;
}

export function InvoiceBatchDialog({
  open,
  onOpenChange,
  role,
  onIssued,
}: InvoiceBatchDialogProps) {
  const { getPreflightSummary, issueInvoiceBatch } = useAdminSampleStore();

  const [billingPeriodId, setBillingPeriodId] = React.useState(
    SAMPLE_BILLING_PERIODS[0]?.id ?? 'bp-2026-10',
  );
  const [selectedRoomCodes, setSelectedRoomCodes] = React.useState<string[]>([]);
  const [allowPartial, setAllowPartial] = React.useState(true);
  const [formError, setFormError] = React.useState<string | null>(null);

  const preflight = React.useMemo(
    () => getPreflightSummary(billingPeriodId),
    [getPreflightSummary, billingPeriodId],
  );

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setSelectedRoomCodes(preflight.eligibleRooms.map((item) => item.contract.roomCode));
  }, [open, billingPeriodId, preflight.eligibleRooms]);

  const toggleRoom = (roomCode: string) => {
    setSelectedRoomCodes((prev) =>
      prev.includes(roomCode)
        ? prev.filter((item) => item !== roomCode)
        : [...prev, roomCode],
    );
  };

  const selectedEligibleItems = preflight.eligibleRooms.filter((item) =>
    selectedRoomCodes.includes(item.contract.roomCode),
  );
  const selectedTotalVnd = selectedEligibleItems.reduce(
    (sum, item) => sum + item.estimatedTotalVnd,
    0,
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const result = issueInvoiceBatch({
      billingPeriodId,
      roomCodes: selectedRoomCodes,
      allowPartial,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    const issuedNumbers = result.data.issuedInvoices
      .map((inv) => inv.invoiceNumber)
      .join(', ');
    const pendingNote =
      result.data.pendingRooms.length > 0
        ? ` Tách ${result.data.pendingRooms.length} phòng thiếu chỉ số (${result.data.pendingRooms.map((p) => p.contract.roomCode).join(', ')}) sang danh sách chờ.`
        : '';

    onIssued?.(
      `Đã phát hành ${result.data.issuedInvoices.length} hóa đơn kỳ ${result.data.periodLabel}: ${issuedNumbers}.${pendingNote}`,
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Kiểm tra dữ liệu & phát hành lô hóa đơn (B06)</DialogTitle>
        <DialogDescription>
          Chỉ phát hành cho phòng có đủ hợp đồng, biểu giá và chỉ số điện/nước kèm ảnh. Phòng thiếu số bị tách riêng, không tự điền 0.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldSet>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="batch-period">Kỳ tính phí cần phát hành</FieldLabel>
              <NativeSelect
                id="batch-period"
                value={billingPeriodId}
                onChange={(e) => {
                  setFormError(null);
                  setBillingPeriodId(e.target.value);
                }}
              >
                {SAMPLE_BILLING_PERIODS.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.label} · Hạn thu {period.dueOn}
                  </option>
                ))}
              </NativeSelect>
              {preflight.alreadyBilledRooms.length > 0 && (
                <FieldDescription>
                  Đã phát hành trước đó trong kỳ này:{' '}
                  {preflight.alreadyBilledRooms.map((r) => r.roomCode).join(', ')} (tự động loại trừ tránh phát hành trùng).
                </FieldDescription>
              )}
            </Field>

            <FieldSeparator>Kiểm tra dữ liệu trước phát hành</FieldSeparator>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium text-foreground">
                  Phòng đủ điều kiện phát hành ({preflight.eligibleRooms.length})
                </div>
                {preflight.eligibleRooms.length > 0 && (
                  <StatusIndicator label="Đủ chỉ số điện & nước" tone="occupied" />
                )}
              </div>

              {preflight.eligibleRooms.length === 0 ? (
                <p className="rounded-md border border-border px-3 py-2.5 text-sm text-muted-foreground">
                  Chưa có phòng nào đủ cả chỉ số điện và nước chưa chốt cho kỳ này.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-md border border-border">
                  {preflight.eligibleRooms.map((item) => {
                    const checked = selectedRoomCodes.includes(item.contract.roomCode);
                    const checkboxId = `batch-room-${item.contract.roomCode}`;
                    return (
                      <Field
                        key={item.contract.roomCode}
                        orientation="horizontal"
                        className="justify-between px-3 py-2.5 hover:bg-accent/40"
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRoom(item.contract.roomCode)}
                            className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
                          />
                          <FieldContent>
                            <FieldLabel htmlFor={checkboxId} className="cursor-pointer">
                              {item.contract.roomCode} · {item.contract.primaryPayer}
                            </FieldLabel>
                            <FieldDescription className="tabular-nums">
                              {item.contract.contractCode} · Điện{' '}
                              {formatNumber(item.electricityReading.consumption)} kWh · Nước{' '}
                              {formatNumber(item.waterReading.consumption)} m³
                            </FieldDescription>
                          </FieldContent>
                        </div>
                        <div className="shrink-0 text-right text-sm font-semibold text-foreground tabular-nums">
                          {formatVnd(item.estimatedTotalVnd)}
                        </div>
                      </Field>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium text-foreground">
                  Danh sách thiếu chỉ số ({preflight.pendingRooms.length})
                </div>
                {preflight.pendingRooms.length > 0 ? (
                  <StatusIndicator label="Tách chờ bổ sung số" tone="expiring" />
                ) : (
                  <StatusIndicator label="Không có phòng thiếu số" tone="occupied" />
                )}
              </div>

              {preflight.pendingRooms.length > 0 && (
                <div className="divide-y divide-border rounded-md border border-border">
                  {preflight.pendingRooms.map((item) => {
                    const missingText = item.missingUtilities
                      .map((u) =>
                        u === 'electricity' ? 'Thiếu chỉ số Điện' : 'Thiếu chỉ số Nước',
                      )
                      .join(' · ');
                    return (
                      <div
                        key={item.contract.roomCode}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium text-foreground">
                            {item.contract.roomCode}
                          </span>{' '}
                          <span className="text-muted-foreground">
                            · {item.contract.primaryPayer}
                          </span>
                          <div className="text-xs text-[var(--status-attention)]">
                            {missingText}
                          </div>
                        </div>
                        <Link
                          to="/admin/meter-readings"
                          onClick={() => onOpenChange(false)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Nhập chỉ số <ArrowRight aria-hidden="true" className="size-3" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {preflight.pendingRooms.length > 0 && (
              <Field
                orientation="horizontal"
                className="items-start rounded-md border border-border px-3 py-2.5"
              >
                <input
                  id="batch-allow-partial"
                  type="checkbox"
                  checked={allowPartial}
                  onChange={(e) => setAllowPartial(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
                />
                <FieldContent>
                  <FieldLabel htmlFor="batch-allow-partial" className="cursor-pointer">
                    Cho phép phát hành từng phần (<code>allowPartial</code>)
                  </FieldLabel>
                  <FieldDescription>
                    Xuất hóa đơn cho các phòng đủ dữ liệu và tách phòng thiếu chỉ số sang kỳ chờ.
                  </FieldDescription>
                </FieldContent>
              </Field>
            )}

            <div className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-foreground">
                <FieldTitle>Số hóa đơn sẽ phát hành:</FieldTitle>
                <span className="font-semibold tabular-nums">
                  {selectedEligibleItems.length} hóa đơn
                  {role === 'admin' && selectedEligibleItems.length > 0
                    ? ` · Tổng dự kiến ${formatVnd(selectedTotalVnd)}`
                    : ''}
                </span>
              </div>
              <p>
                Hóa đơn phát hành và các chỉ số điện/nước liên quan sẽ ở trạng thái bất biến (chỉ hủy khi chưa phát sinh phân bổ tiền).
              </p>
            </div>
          </FieldGroup>
        </FieldSet>

        {formError && <FieldError>{formError}</FieldError>}

        <DialogFooter className="border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button type="submit" disabled={selectedEligibleItems.length === 0}>
            Phát hành {selectedEligibleItems.length} hóa đơn
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
