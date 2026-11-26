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
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import { SAMPLE_BILLING_PERIODS } from '@/features/admin/data/sample-portal-data';
import {
  fetchInvoicePreflightApi,
  issueInvoiceBatchApi,
  type ApiBillingPeriodItem,
  type ApiInvoicePreflight,
} from '@/features/admin/lib/billing-api';
import { formatNumber, formatVnd } from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

interface InvoiceBatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminPortalRole;
  liveMode?: boolean;
  billingPeriods?: ApiBillingPeriodItem[];
  onIssued?: (message: string) => void;
}

export function InvoiceBatchDialog({
  open,
  onOpenChange,
  role,
  liveMode = false,
  billingPeriods = [],
  onIssued,
}: InvoiceBatchDialogProps) {
  const { getPreflightSummary, issueInvoiceBatch } = useAdminSampleStore();

  const [billingPeriodId, setBillingPeriodId] = React.useState(
    liveMode ? billingPeriods[0]?.id ?? '' : SAMPLE_BILLING_PERIODS[0]?.id ?? 'bp-2026-10',
  );
  const [selectedKeys, setSelectedKeys] = React.useState<string[]>([]);
  const [allowPartial, setAllowPartial] = React.useState(true);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [apiPreflight, setApiPreflight] = React.useState<ApiInvoicePreflight | null>(null);
  const [loadingPreflight, setLoadingPreflight] = React.useState(false);
  const [issuing, setIssuing] = React.useState(false);

  const samplePreflight = React.useMemo(
    () => (liveMode ? null : getPreflightSummary(billingPeriodId)),
    [liveMode, getPreflightSummary, billingPeriodId],
  );

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (liveMode) {
      const nextPeriodId = billingPeriods.some((p) => p.id === billingPeriodId)
        ? billingPeriodId
        : billingPeriods[0]?.id ?? '';
      setBillingPeriodId(nextPeriodId);
    } else if (samplePreflight) {
      setSelectedKeys(samplePreflight.eligibleRooms.map((item) => item.contract.roomCode));
    }
  }, [open, liveMode, billingPeriods, billingPeriodId, samplePreflight]);

  React.useEffect(() => {
    if (!open || !liveMode || !billingPeriodId) return;
    let active = true;
    setLoadingPreflight(true);
    setFormError(null);
    fetchInvoicePreflightApi(billingPeriodId)
      .then((data) => {
        if (!active) return;
        setApiPreflight(data);
        setSelectedKeys(data.ready.map((item) => item.contractId));
      })
      .catch((err) => {
        if (!active) return;
        setApiPreflight(null);
        setSelectedKeys([]);
        setFormError(
          err instanceof Error ? err.message : 'Không tải được dữ liệu kiểm tra kỳ hóa đơn.',
        );
      })
      .finally(() => {
        if (active) setLoadingPreflight(false);
      });
    return () => {
      active = false;
    };
  }, [open, liveMode, billingPeriodId]);

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const eligibleRows = liveMode
    ? (apiPreflight?.ready ?? []).map((item) => ({
        key: item.contractId,
        roomCode: item.roomCode,
        primaryPayer: item.primaryPayer,
        contractCode: item.contractCode,
        electricityConsumption: item.electricityConsumption,
        waterConsumption: item.waterConsumption,
        estimatedTotalVnd: item.estimatedTotalVnd ?? null,
      }))
    : (samplePreflight?.eligibleRooms ?? []).map((item) => ({
        key: item.contract.roomCode,
        roomCode: item.contract.roomCode,
        primaryPayer: item.contract.primaryPayer,
        contractCode: item.contract.contractCode,
        electricityConsumption: item.electricityReading.consumption,
        waterConsumption: item.waterReading.consumption,
        estimatedTotalVnd: item.estimatedTotalVnd as number | null,
      }));

  const pendingRows = liveMode
    ? (apiPreflight?.pendingMeter ?? []).map((item) => ({
        key: item.contractId,
        roomCode: item.roomCode,
        primaryPayer: item.primaryPayer,
        missingUtilities: item.missingUtilities,
      }))
    : (samplePreflight?.pendingRooms ?? []).map((item) => ({
        key: item.contract.roomCode,
        roomCode: item.contract.roomCode,
        primaryPayer: item.contract.primaryPayer,
        missingUtilities: item.missingUtilities,
      }));

  const alreadyBilledRoomCodes = liveMode
    ? (apiPreflight?.alreadyIssued ?? []).map((r) => r.roomCode)
    : (samplePreflight?.alreadyBilledRooms ?? []).map((r) => r.roomCode);

  const selectedEligibleItems = eligibleRows.filter((item) => selectedKeys.includes(item.key));
  const selectedTotalVnd = selectedEligibleItems.reduce(
    (sum, item) => sum + (item.estimatedTotalVnd ?? 0),
    0,
  );
  const tariffsBlocked = liveMode && apiPreflight !== null && !apiPreflight.tariffsReady;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (liveMode) {
      if (!billingPeriodId) {
        setFormError('Vui lòng chọn kỳ tính phí hợp lệ.');
        return;
      }
      if (tariffsBlocked) {
        setFormError('Chưa cấu hình đầy đủ biểu giá điện và nước có hiệu lực cho kỳ này.');
        return;
      }
      if (pendingRows.length > 0 && !allowPartial) {
        setFormError(
          'Vui lòng bật cho phép phát hành từng phần hoặc bổ sung đủ chỉ số các phòng còn thiếu.',
        );
        return;
      }
      if (selectedKeys.length === 0) {
        setFormError('Vui lòng chọn ít nhất một phòng đủ điều kiện để phát hành.');
        return;
      }

      setIssuing(true);
      try {
        const res = await issueInvoiceBatchApi({
          billingPeriodId,
          contractIds: selectedKeys,
        });
        const issuedNumbers = res.issued.map((inv) => inv.invoiceNumber).join(', ');
        const periodLabel = apiPreflight?.billingPeriod.label ?? '';
        const pendingNote =
          res.skippedPendingMeter.length > 0
            ? ` Tách ${res.skippedPendingMeter.length} phòng thiếu chỉ số.`
            : '';
        onIssued?.(
          res.issued.length > 0
            ? `Đã phát hành ${res.issued.length} hóa đơn ${periodLabel}: ${issuedNumbers}.${pendingNote}`
            : 'Không có hóa đơn mới nào được phát hành (các phòng đã có hóa đơn kỳ này).',
        );
        onOpenChange(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Không thể phát hành lô hóa đơn.');
      } finally {
        setIssuing(false);
      }
      return;
    }

    const result = issueInvoiceBatch({
      billingPeriodId,
      roomCodes: selectedKeys,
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
        <DialogTitle>Kiểm tra dữ liệu &amp; phát hành lô hóa đơn</DialogTitle>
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
                {liveMode ? (
                  billingPeriods.length === 0 ? (
                    <option value="">Chưa có kỳ tính phí</option>
                  ) : (
                    billingPeriods.map((period) => (
                      <option key={period.id} value={period.id}>
                        {period.label} ({period.code}) · Hạn thu {period.dueOn}
                      </option>
                    ))
                  )
                ) : (
                  SAMPLE_BILLING_PERIODS.map((period) => (
                    <option key={period.id} value={period.id}>
                      {period.label} · Hạn thu {period.dueOn}
                    </option>
                  ))
                )}
              </NativeSelect>
              {alreadyBilledRoomCodes.length > 0 && (
                <FieldDescription>
                  Đã phát hành trước đó trong kỳ này: {alreadyBilledRoomCodes.join(', ')} (tự động loại trừ tránh phát hành trùng).
                </FieldDescription>
              )}
            </Field>

            {tariffsBlocked && (
              <FieldError>
                Thiếu biểu giá có hiệu lực cho:{' '}
                {apiPreflight.missingTariffs
                  .map((u) => (u === 'electricity' ? 'Điện' : 'Nước'))
                  .join(', ')}
                .{' '}
                <Link
                  to="/admin/settings?tab=pricing"
                  onClick={() => onOpenChange(false)}
                  className="underline underline-offset-4"
                >
                  {role === 'admin'
                    ? 'Cấu hình biểu giá ngay'
                    : 'Xem biểu giá hiện hành & liên hệ Admin bổ sung'}
                </Link>
              </FieldError>
            )}

            <FieldSeparator>Kiểm tra dữ liệu trước phát hành</FieldSeparator>

            {loadingPreflight ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-12 w-full rounded-md" />
                <Skeleton className="h-12 w-full rounded-md" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-foreground">
                      Phòng đủ điều kiện phát hành ({eligibleRows.length})
                    </div>
                    {eligibleRows.length > 0 && (
                      <StatusIndicator label="Đủ chỉ số điện & nước" tone="occupied" />
                    )}
                  </div>

                  {eligibleRows.length === 0 ? (
                    <p className="rounded-md border border-border px-3 py-2.5 text-sm text-muted-foreground">
                      Chưa có phòng nào đủ cả chỉ số điện và nước chưa chốt cho kỳ này.
                    </p>
                  ) : (
                    <div className="divide-y divide-border rounded-md border border-border">
                      {eligibleRows.map((item) => {
                        const checked = selectedKeys.includes(item.key);
                        const checkboxId = `batch-room-${item.key}`;
                        return (
                          <Field
                            key={item.key}
                            orientation="horizontal"
                            className="justify-between px-3 py-2.5 hover:bg-accent/40"
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                id={checkboxId}
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleKey(item.key)}
                                className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
                              />
                              <FieldContent>
                                <FieldLabel htmlFor={checkboxId} className="cursor-pointer">
                                  {item.roomCode} · {item.primaryPayer}
                                </FieldLabel>
                                <FieldDescription className="tabular-nums">
                                  {item.contractCode} · Điện{' '}
                                  {formatNumber(item.electricityConsumption)} kWh · Nước{' '}
                                  {formatNumber(item.waterConsumption)} m³
                                </FieldDescription>
                              </FieldContent>
                            </div>
                            {role === 'admin' && item.estimatedTotalVnd !== null && (
                              <div className="shrink-0 text-right text-sm font-semibold text-foreground tabular-nums">
                                {formatVnd(item.estimatedTotalVnd)}
                              </div>
                            )}
                          </Field>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-foreground">
                      Danh sách thiếu chỉ số ({pendingRows.length})
                    </div>
                    {pendingRows.length > 0 ? (
                      <StatusIndicator label="Tách chờ bổ sung số" tone="expiring" />
                    ) : (
                      <StatusIndicator label="Không có phòng thiếu số" tone="occupied" />
                    )}
                  </div>

                  {pendingRows.length > 0 && (
                    <div className="divide-y divide-border rounded-md border border-border">
                      {pendingRows.map((item) => {
                        const missingText = item.missingUtilities
                          .map((u) =>
                            u === 'electricity' ? 'Thiếu chỉ số Điện' : 'Thiếu chỉ số Nước',
                          )
                          .join(' · ');
                        return (
                          <div
                            key={item.key}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                          >
                            <div>
                              <span className="font-medium text-foreground">
                                {item.roomCode}
                              </span>{' '}
                              <span className="text-muted-foreground">
                                · {item.primaryPayer}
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

                {pendingRows.length > 0 && (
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
                        Cho phép phát hành từng phần
                      </FieldLabel>
                      <FieldDescription>
                        Xuất hóa đơn cho các phòng đủ dữ liệu và tách phòng thiếu chỉ số sang kỳ chờ.
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                )}
              </>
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
          <Button
            type="button"
            variant="outline"
            isDisabled={issuing}
            onClick={() => onOpenChange(false)}
          >
            Đóng
          </Button>
          <Button
            type="submit"
            isDisabled={
              issuing ||
              loadingPreflight ||
              tariffsBlocked ||
              selectedEligibleItems.length === 0
            }
          >
            {issuing && <Spinner data-icon="inline-start" aria-hidden="true" />}
            Phát hành {selectedEligibleItems.length} hóa đơn
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
