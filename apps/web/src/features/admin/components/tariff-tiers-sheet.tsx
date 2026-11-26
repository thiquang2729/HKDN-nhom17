import * as React from 'react';
import { AlertCircle, CopyPlus, Lock, Plus, Trash2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import {
  formatIsoDateToDisplay,
  formatVnd,
} from '@/features/admin/lib/format';
import {
  type ApiTariffPlan,
  type TariffTierPayload,
  updateTariffPlanApi,
} from '@/features/admin/lib/settings-api';

interface DraftTierRow {
  key: string;
  fromQuantity: string;
  toQuantity: string;
  unitPriceVnd: string;
}

interface TariffTiersSheetProps {
  plan: ApiTariffPlan | null;
  open: boolean;
  canManage: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateNewVersion: (plan: ApiTariffPlan) => void;
  onSaved: (plan: ApiTariffPlan) => void;
}

function toDraftRows(plan: ApiTariffPlan): DraftTierRow[] {
  const sorted = [...plan.tiers].sort((a, b) => a.position - b.position);
  if (sorted.length === 0) {
    return [
      {
        key: 'row-1',
        fromQuantity: '0',
        toQuantity: '',
        unitPriceVnd: plan.utility === 'electricity' ? '3500' : '20000',
      },
    ];
  }
  return sorted.map((tier, idx) => ({
    key: tier.id || `row-${idx + 1}`,
    fromQuantity: String(tier.fromQuantity),
    toQuantity: tier.toQuantity === null ? '' : String(tier.toQuantity),
    unitPriceVnd: String(tier.unitPriceVnd),
  }));
}

export function TariffTiersSheet({
  plan,
  open,
  canManage,
  onOpenChange,
  onCreateNewVersion,
  onSaved,
}: TariffTiersSheetProps) {
  const [rows, setRows] = React.useState<DraftTierRow[]>([]);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open || !plan) return;
    setRows(toDraftRows(plan));
    setErrorMsg(null);
  }, [open, plan]);

  if (!plan) return null;

  const isLocked = plan.usedOnIssuedInvoice || !canManage;
  const unitLabel = plan.utility === 'electricity' ? 'kWh' : 'm³';
  const isFixed = plan.pricingMethod === 'fixed';

  const handleRowChange = (
    index: number,
    field: 'fromQuantity' | 'toQuantity' | 'unitPriceVnd',
    value: string,
  ) => {
    setRows((current) => {
      const next = current.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      );
      if (field === 'toQuantity' && index + 1 < next.length) {
        next[index + 1] = {
          ...next[index + 1]!,
          fromQuantity: value,
        };
      }
      return next;
    });
  };

  const handleAddTier = () => {
    setRows((current) => {
      const last = current[current.length - 1];
      const nextFrom = last?.toQuantity.trim()
        ? last.toQuantity.trim()
        : last
          ? String((Number(last.fromQuantity) || 0) + 50)
          : '0';
      const updated = current.map((row, idx) =>
        idx === current.length - 1 && !row.toQuantity.trim()
          ? { ...row, toQuantity: nextFrom }
          : row,
      );
      return [
        ...updated,
        {
          key: `row-${Date.now()}-${updated.length}`,
          fromQuantity: nextFrom,
          toQuantity: '',
          unitPriceVnd: last?.unitPriceVnd ?? '0',
        },
      ];
    });
  };

  const handleRemoveTier = (index: number) => {
    setRows((current) => {
      if (current.length <= 1) return current;
      const filtered = current.filter((_, idx) => idx !== index);
      return filtered.map((row, idx) => {
        if (idx === 0) return { ...row, fromQuantity: '0' };
        const prevTo = filtered[idx - 1]?.toQuantity ?? '';
        return { ...row, fromQuantity: prevTo };
      });
    });
  };

  const handleSave = async () => {
    if (isLocked || isSaving) return;
    setErrorMsg(null);

    const payload: TariffTierPayload[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const fromQty = Number(row.fromQuantity);
      const toRaw = row.toQuantity.trim();
      const toQty = toRaw === '' ? null : Number(toRaw);
      const unitPrice = Number(row.unitPriceVnd.replace(/[.,\s]/g, ''));

      if (!Number.isFinite(fromQty) || fromQty < 0) {
        setErrorMsg(`Bậc ${i + 1}: sản lượng bắt đầu không hợp lệ.`);
        return;
      }
      if (toQty !== null && (!Number.isFinite(toQty) || toQty <= fromQty)) {
        setErrorMsg(`Bậc ${i + 1}: sản lượng kết thúc phải lớn hơn mức bắt đầu.`);
        return;
      }
      if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) {
        setErrorMsg(`Bậc ${i + 1}: đơn giá phải là số nguyên không âm.`);
        return;
      }

      payload.push({
        position: i + 1,
        fromQuantity: fromQty,
        toQuantity: toQty,
        unitPriceVnd: unitPrice,
      });
    }

    setIsSaving(true);
    try {
      const updated = await updateTariffPlanApi(plan.id, { tiers: payload }, plan.etag);
      toast.add({
        type: 'success',
        title: 'Đã lưu bậc đơn giá',
        description: updated.name,
      });
      onSaved(updated);
      onOpenChange(false);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Không lưu được cấu hình bậc giá.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              {plan.utility === 'electricity' ? 'Điện' : 'Nước'}
            </Badge>
            <Badge variant="secondary">
              {isFixed ? 'Cố định' : 'Bậc thang'} · v{plan.version}
            </Badge>
            {plan.usedOnIssuedInvoice && (
              <Badge variant="outline">
                <Lock data-icon="inline-start" aria-hidden="true" />
                Đã dùng trên hóa đơn
              </Badge>
            )}
          </div>
          <SheetTitle className="mt-1">{plan.name}</SheetTitle>
          <SheetDescription>
            Hiệu lực từ {formatIsoDateToDisplay(plan.validFrom)}
            {plan.validTo ? ` đến ${formatIsoDateToDisplay(plan.validTo)}` : ' · không giới hạn'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
          {plan.usedOnIssuedInvoice && (
            <Alert>
              <Lock aria-hidden="true" />
              <AlertTitle>Biểu giá đã khóa chỉnh sửa</AlertTitle>
              <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-2">
                <span>
                  Biểu giá đã áp dụng cho hóa đơn phát hành. Tạo phiên bản mới nếu cần đổi giá.
                </span>
                {canManage && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      onOpenChange(false);
                      onCreateNewVersion(plan);
                    }}
                  >
                    <CopyPlus data-icon="inline-start" aria-hidden="true" />
                    Tạo phiên bản mới
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-14">Bậc</TableHead>
                  <TableHead>Từ ({unitLabel})</TableHead>
                  <TableHead>Đến ({unitLabel})</TableHead>
                  <TableHead className="text-right">Đơn giá (đ/{unitLabel})</TableHead>
                  {!isLocked && !isFixed && <TableHead className="w-10" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium tabular-nums">
                      Bậc {idx + 1}
                    </TableCell>
                    <TableCell>
                      {isLocked ? (
                        <span className="tabular-nums">{row.fromQuantity}</span>
                      ) : (
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          disabled={idx === 0 || isFixed}
                          value={row.fromQuantity}
                          onChange={(event) =>
                            handleRowChange(idx, 'fromQuantity', event.target.value)
                          }
                          className="h-8 w-24 tabular-nums"
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      {isLocked ? (
                        <span className="tabular-nums">
                          {row.toQuantity === '' ? '∞' : row.toQuantity}
                        </span>
                      ) : (
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          disabled={isFixed}
                          placeholder="∞"
                          value={row.toQuantity}
                          onChange={(event) =>
                            handleRowChange(idx, 'toQuantity', event.target.value)
                          }
                          className="h-8 w-24 tabular-nums"
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isLocked ? (
                        <span className="font-medium tabular-nums">
                          {formatVnd(Number(row.unitPriceVnd) || 0)}
                        </span>
                      ) : (
                        <Input
                          inputMode="numeric"
                          value={row.unitPriceVnd}
                          onChange={(event) =>
                            handleRowChange(idx, 'unitPriceVnd', event.target.value)
                          }
                          className="ml-auto h-8 w-28 text-right tabular-nums"
                        />
                      )}
                    </TableCell>
                    {!isLocked && !isFixed && (
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Xóa bậc ${idx + 1}`}
                          isDisabled={rows.length <= 1}
                          onClick={() => handleRemoveTier(idx)}
                        >
                          <Trash2 className="size-3.5 text-muted-foreground" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {!isLocked && !isFixed && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddTier}
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm bậc
            </Button>
          )}

          {errorMsg && (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}
        </div>

        <SheetFooter className="border-t border-border pt-4">
          <div className="flex w-full justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isDisabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Đóng
            </Button>
            {!isLocked && (
              <Button
                type="button"
                size="sm"
                isDisabled={isSaving}
                onClick={() => void handleSave()}
              >
                {isSaving && <Spinner data-icon="inline-start" aria-hidden="true" />}
                Lưu bậc giá
              </Button>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
