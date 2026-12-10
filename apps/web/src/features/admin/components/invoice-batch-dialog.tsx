import * as React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Dialog,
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
  FieldSet,
  FieldTitle,
} from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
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
  billingPeriods?: ApiBillingPeriodItem[];
  onIssued?: (message: string) => void;
}

export function InvoiceBatchDialog({
  open,
  onOpenChange,
  role,
  billingPeriods = [],
  onIssued,
}: InvoiceBatchDialogProps) {
  const [billingPeriodId, setBillingPeriodId] = React.useState(
    billingPeriods[0]?.id ?? '',
  );
  const [selectedKeys, setSelectedKeys] = React.useState<string[]>([]);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [apiPreflight, setApiPreflight] = React.useState<ApiInvoicePreflight | null>(null);
  const [loadingPreflight, setLoadingPreflight] = React.useState(false);
  const [issuing, setIssuing] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    const nextPeriodId = billingPeriods.some((p) => p.id === billingPeriodId)
      ? billingPeriodId
      : billingPeriods[0]?.id ?? '';
    setBillingPeriodId(nextPeriodId);
  }, [open, billingPeriods, billingPeriodId]);

  React.useEffect(() => {
    if (!open || !billingPeriodId) return;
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
  }, [open, billingPeriodId]);

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const eligibleRows = (apiPreflight?.ready ?? []).map((item) => ({
    key: item.contractId,
    roomCode: item.roomCode,
    primaryPayer: item.primaryPayer,
    contractCode: item.contractCode,
    electricityConsumption: item.electricityConsumption,
    waterConsumption: item.waterConsumption,
    estimatedTotalVnd: item.estimatedTotalVnd ?? null,
  }));

  const pendingRows = (apiPreflight?.pendingMeter ?? []).map((item) => ({
    key: item.contractId,
    roomCode: item.roomCode,
    primaryPayer: item.primaryPayer,
    missingUtilities: item.missingUtilities,
  }));


  const selectedEligibleItems = eligibleRows.filter((item) => selectedKeys.includes(item.key));
  const selectedTotalVnd = selectedEligibleItems.reduce(
    (sum, item) => sum + (item.estimatedTotalVnd ?? 0),
    0,
  );
  const tariffsBlocked = apiPreflight !== null && !apiPreflight.tariffsReady;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!billingPeriodId) {
      setFormError('Vui lòng chọn kỳ tính phí hợp lệ.');
      return;
    }
    if (tariffsBlocked) {
      setFormError('Chưa cấu hình đầy đủ biểu giá điện và nước có hiệu lực cho kỳ này.');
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
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Phát hành hóa đơn</DialogTitle>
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
                {billingPeriods.length === 0 ? (
                  <option value="">Chưa có kỳ tính phí</option>
                ) : (
                  billingPeriods.map((period) => (
                    <option key={period.id} value={period.id}>
                      {period.label}
                    </option>
                  ))
                )}
              </NativeSelect>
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

                  {eligibleRows.length > 0 && (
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
                    {pendingRows.length === 0 && (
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
              </>
            )}

            <div className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm text-foreground">
                <FieldTitle>Số hóa đơn sẽ phát hành:</FieldTitle>
                <span className="font-semibold tabular-nums">
                  {selectedEligibleItems.length} hóa đơn
                  {role === 'admin' && selectedEligibleItems.length > 0
                    ? ` · Tổng dự kiến ${formatVnd(selectedTotalVnd)}`
                    : ''}
                </span>
              </div>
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
            Phát hành
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
