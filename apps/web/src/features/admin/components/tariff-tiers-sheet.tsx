import * as React from 'react';
import { Lock, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
  TariffPlanSampleItem,
  TariffTierSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  formatIsoDateToDisplay,
  formatNumber,
  formatVnd,
  formatVndInWords,
} from '@/features/admin/lib/format';

interface TariffTiersSheetProps {
  plan: TariffPlanSampleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateNewVersion: (plan: TariffPlanSampleItem) => void;
}

function getTierCoverageWarning(
  plan: TariffPlanSampleItem,
  sortedTiers: readonly TariffTierSampleItem[],
): string | null {
  if (sortedTiers.length === 0) {
    return 'Biểu giá chưa có bậc nào. Cần thêm ít nhất 1 bậc từ 0 đến ∞ để tính tiền điện/nước.';
  }
  const first = sortedTiers[0];
  if (first && first.fromQuantity !== 0) {
    return 'Bậc đầu tiên phải bắt đầu từ sản lượng 0.';
  }
  for (let idx = 1; idx < sortedTiers.length; idx += 1) {
    const prev = sortedTiers[idx - 1];
    const curr = sortedTiers[idx];
    if (!prev || !curr) continue;
    if (prev.toQuantity === null) {
      return `Bậc ${prev.position} đã mở tới ∞ nên không thể có bậc tiếp theo.`;
    }
    if (Math.abs(curr.fromQuantity - prev.toQuantity) > 0.0001) {
      return `Đang bị hở khoảng giữa Bậc ${prev.position} (đến ${prev.toQuantity}) và Bậc ${curr.position} (từ ${curr.fromQuantity}).`;
    }
  }
  const last = sortedTiers[sortedTiers.length - 1];
  if (plan.pricingMethod === 'tiered' && last && last.toQuantity !== null) {
    return `Bậc cuối (Bậc ${last.position}) đang đóng ở ${last.toQuantity}; nên để trống mức kết thúc (∞) để bao phủ mọi sản lượng phát sinh.`;
  }
  return null;
}

export function TariffTiersSheet({
  plan,
  open,
  onOpenChange,
  onCreateNewVersion,
}: TariffTiersSheetProps) {
  const {
    tariffTiers,
    createTariffTier,
    updateTariffTier,
    deleteTariffTier,
  } = useAdminSampleStore();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTier, setEditingTier] = React.useState<TariffTierSampleItem | null>(null);
  const [positionText, setPositionText] = React.useState('1');
  const [fromQtyText, setFromQtyText] = React.useState('0');
  const [toQtyText, setToQtyText] = React.useState('');
  const [unitPriceText, setUnitPriceText] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  React.useEffect(() => { if (!feedback) return; const timer = window.setTimeout(() => setFeedback(null), 3000); return () => window.clearTimeout(timer); }, [feedback]);

  const planTiers = React.useMemo(() => {
    if (!plan) return [];
    return tariffTiers
      .filter((t) => t.tariffPlanId === plan.id)
      .sort((a, b) => a.position - b.position || a.fromQuantity - b.fromQuantity);
  }, [tariffTiers, plan]);

  React.useEffect(() => {
    if (!open) {
      setFormOpen(false);
      setEditingTier(null);
      setErrorMsg(null);
      setFeedback(null);
    }
  }, [open, plan?.id]);

  if (!plan) {
    return null;
  }

  const unitLabel = plan.utility === 'electricity' ? 'kWh' : 'm³';
  const isImmutable = plan.usedOnIssuedInvoice;
  const coverageWarning = getTierCoverageWarning(plan, planTiers);

  const openAddForm = () => {
    setErrorMsg(null);
    setEditingTier(null);
    const lastTier = planTiers[planTiers.length - 1];
    const nextPosition = lastTier ? lastTier.position + 1 : 1;
    const nextFrom = lastTier?.toQuantity ?? (lastTier ? lastTier.fromQuantity : 0);
    setPositionText(String(nextPosition));
    setFromQtyText(String(nextFrom));
    setToQtyText('');
    setUnitPriceText(plan.utility === 'electricity' ? '3500' : '22000');
    setFormOpen(true);
  };

  const openEditForm = (tier: TariffTierSampleItem) => {
    setErrorMsg(null);
    setEditingTier(tier);
    setPositionText(String(tier.position));
    setFromQtyText(String(tier.fromQuantity));
    setToQtyText(tier.toQuantity === null ? '' : String(tier.toQuantity));
    setUnitPriceText(String(tier.unitPriceVnd));
    setFormOpen(true);
  };

  const handleDeleteTier = (tier: TariffTierSampleItem) => {
    setErrorMsg(null);
    const result = deleteTariffTier(tier.id);
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setFeedback(`Đã xóa Bậc ${tier.position}.`);
    if (editingTier?.id === tier.id) {
      setFormOpen(false);
      setEditingTier(null);
    }
  };

  const parsedPrice = Number(unitPriceText.replace(/[.,\s]/g, ''));
  const validPrice = Number.isSafeInteger(parsedPrice) && parsedPrice >= 0;
  const priceWords =
    validPrice && unitPriceText.trim() !== '' ? formatVndInWords(parsedPrice) : '';

  const handleSaveTier = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    const position = Number(positionText);
    const fromQuantity = Number(fromQtyText);
    const toQuantity = toQtyText.trim() === '' ? null : Number(toQtyText);

    if (
      !Number.isInteger(position) ||
      !Number.isFinite(fromQuantity) ||
      (toQuantity !== null && !Number.isFinite(toQuantity)) ||
      !validPrice
    ) {
      setErrorMsg('Vui lòng nhập đầy đủ số hợp lệ cho bậc, sản lượng và đơn giá.');
      return;
    }

    if (editingTier) {
      const result = updateTariffTier(editingTier.id, {
        position,
        fromQuantity,
        toQuantity,
        unitPriceVnd: parsedPrice,
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setFeedback(`Đã cập nhật Bậc ${result.data.position}.`);
      setFormOpen(false);
      setEditingTier(null);
      return;
    }

    const result = createTariffTier({
      tariffPlanId: plan.id,
      position,
      fromQuantity,
      toQuantity,
      unitPriceVnd: parsedPrice,
    });
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setFeedback(`Đã thêm Bậc ${result.data.position}.`);
    setFormOpen(false);
  };

  const canAddTier =
    !isImmutable && !(plan.pricingMethod === 'fixed' && planTiers.length >= 1);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto bg-card sm:max-w-2xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <SheetTitle className="text-base">{plan.name}</SheetTitle>
            <StatusIndicator
              label={
                isImmutable
                  ? 'Đã lên hóa đơn · Bất biến'
                  : 'Chưa dùng · Chỉnh sửa được'
              }
              tone={isImmutable ? 'occupied' : 'neutral'}
            />
          </div>
          <SheetDescription>
            {plan.utility === 'electricity' ? 'Điện (kWh)' : 'Nước (m³)'} ·{' '}
            {plan.pricingMethod === 'fixed' ? 'Cố định 1 bậc [0, ∞)' : 'Bậc thang theo sản lượng'}{' '}
            · Hiệu lực {formatIsoDateToDisplay(plan.validFrom)} –{' '}
            {formatIsoDateToDisplay(plan.validTo)}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-4 pb-4">
          {isImmutable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2 text-foreground">
                <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                Biểu giá này đã dùng trên hóa đơn phát hành nên không được thêm, sửa hoặc xóa bậc giá (FR.09.3.1).
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  onOpenChange(false);
                  onCreateNewVersion(plan);
                }}
              >
                Tạo phiên bản thời hiệu mới
              </Button>
            </div>
          )}

          {coverageWarning && (
            <p
              role="alert"
              className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-[var(--status-attention)]"
            >
              {coverageWarning}
            </p>
          )}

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
                Danh sách bậc giá ({planTiers.length})
              </h3>
              {canAddTier && !formOpen && (
                <Button type="button" size="xs" variant="outline" onClick={openAddForm}>
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Thêm bậc giá
                </Button>
              )}
            </div>

            {planTiers.length === 0 ? (
              <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">
                Chưa có bậc giá nào trong biểu giá này.
              </p>
            ) : (
              <Table aria-label="Bảng các bậc đơn giá">
                <TableHeader>
                  <TableRow>
                    <TableHead>Bậc</TableHead>
                    <TableHead className="text-right">Từ ({unitLabel})</TableHead>
                    <TableHead className="text-right">Đến ({unitLabel})</TableHead>
                    <TableHead className="text-right">Đơn giá / {unitLabel}</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {planTiers.map((tier) => (
                    <TableRow key={tier.id}>
                      <TableCell className="font-medium tabular-nums">
                        Bậc {tier.position}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(tier.fromQuantity)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {tier.toQuantity === null ? '∞' : formatNumber(tier.toQuantity)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground tabular-nums">
                        {formatVnd(tier.unitPriceVnd)}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenuTrigger>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Thao tác bậc ${tier.position}`}
                          >
                            <MoreHorizontal />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>Bậc {tier.position}</DropdownMenuLabel>
                              <DropdownMenuItem
                                textValue="Sửa bậc giá"
                                isDisabled={isImmutable}
                                onAction={() => openEditForm(tier)}
                              >
                                <Pencil />
                                Sửa bậc giá
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                textValue="Xóa bậc giá"
                                variant="destructive"
                                isDisabled={isImmutable}
                                onAction={() => handleDeleteTier(tier)}
                              >
                                <Trash2 />
                                Xóa bậc giá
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

          {formOpen && !isImmutable && (
            <form
              onSubmit={handleSaveTier}
              className="space-y-4 rounded-lg border border-border bg-muted/20 p-4"
            >
              <div className="text-sm font-semibold text-foreground">
                {editingTier ? `Sửa Bậc ${editingTier.position}` : 'Thêm bậc giá mới'}
              </div>
              <FieldSet>
                <FieldGroup className="gap-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field>
                      <FieldLabel htmlFor="tier-pos">Thứ tự bậc *</FieldLabel>
                      <Input
                        id="tier-pos"
                        type="number"
                        min="1"
                        step="1"
                        placeholder="1"
                        value={positionText}
                        onChange={(e) => setPositionText(e.target.value)}
                        className="bg-card tabular-nums"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="tier-from">Từ mức ({unitLabel}) *</FieldLabel>
                      <Input
                        id="tier-from"
                        type="number"
                        min="0"
                        step="0.001"
                        disabled={plan.pricingMethod === 'fixed'}
                        placeholder="0"
                        value={fromQtyText}
                        onChange={(e) => setFromQtyText(e.target.value)}
                        className="bg-card tabular-nums"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="tier-to">
                        Đến mức (trống = ∞)
                      </FieldLabel>
                      <Input
                        id="tier-to"
                        type="number"
                        min="0.001"
                        step="0.001"
                        disabled={plan.pricingMethod === 'fixed'}
                        placeholder="∞"
                        value={toQtyText}
                        onChange={(e) => setToQtyText(e.target.value)}
                        className="bg-card tabular-nums"
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel htmlFor="tier-price">
                      Đơn giá (VNĐ / {unitLabel}) *
                    </FieldLabel>
                    <Input
                      id="tier-price"
                      type="number"
                      min="0"
                      step="100"
                        placeholder="2000"
                      value={unitPriceText}
                      onChange={(e) => setUnitPriceText(e.target.value)}
                      className="bg-card tabular-nums"
                    />
                    {validPrice && unitPriceText.trim() !== '' && (
                      <FieldDescription className="space-y-0.5 tabular-nums">
                        <span className="block font-medium text-foreground">
                          {formatVnd(parsedPrice)} / {unitLabel}
                        </span>
                        {priceWords && (
                          <span className="block text-muted-foreground">
                            Bằng chữ: {priceWords}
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
                    setEditingTier(null);
                    setErrorMsg(null);
                  }}
                >
                  Hủy
                </Button>
                <Button type="submit" size="sm">
                  {editingTier ? 'Lưu bậc giá' : 'Thêm bậc giá'}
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

