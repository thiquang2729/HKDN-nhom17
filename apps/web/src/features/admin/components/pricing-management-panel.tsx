import * as React from 'react';
import {
  CopyPlus,
  Edit3,
  Layers,
  Lock,
  MoreHorizontal,
  Plus,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ServiceDialog } from '@/features/admin/components/service-dialog';
import { ServiceRatesSheet } from '@/features/admin/components/service-rates-sheet';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { TariffPlanDialog } from '@/features/admin/components/tariff-plan-dialog';
import { TariffTiersSheet } from '@/features/admin/components/tariff-tiers-sheet';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import type {
  ServiceBillingBasis,
  ServiceRateSampleItem,
  ServiceSampleItem,
  TariffPlanSampleItem,
  TariffTierSampleItem,
} from '@/features/admin/data/sample-portal-data';
import {
  formatIsoDateToDisplay,
  formatVnd,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type UtilityFilter = 'all' | 'electricity' | 'water';
type ServiceStatusFilter = 'all' | 'active' | 'inactive';

const UTILITY_FILTER_OPTIONS: readonly { value: UtilityFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'electricity', label: 'Điện' },
  { value: 'water', label: 'Nước' },
];

const SERVICE_FILTER_OPTIONS: readonly { value: ServiceStatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang cung cấp' },
  { value: 'inactive', label: 'Tạm ngừng' },
];

const BILLING_BASIS_LABELS: Record<ServiceBillingBasis, string> = {
  per_room: 'Theo phòng',
  per_resident: 'Theo nhân khẩu',
  per_vehicle: 'Theo phương tiện',
};

const BILLING_BASIS_UNITS: Record<ServiceBillingBasis, string> = {
  per_room: 'phòng',
  per_resident: 'nhân khẩu',
  per_vehicle: 'phương tiện',
};

const UTILITY_LABELS: Record<TariffPlanSampleItem['utility'], string> = {
  electricity: 'Điện',
  water: 'Nước',
};

const UTILITY_UNITS: Record<TariffPlanSampleItem['utility'], string> = {
  electricity: 'kWh',
  water: 'm³',
};

function getEffectiveStatusMeta(
  validFrom: string,
  validTo: string | null,
  todayIso: string,
): { label: string; tone: StatusTone } {
  if (validFrom > todayIso) {
    return { label: 'Sắp áp dụng', tone: 'reserved' };
  }
  if (validTo !== null && validTo < todayIso) {
    return { label: 'Hết hiệu lực', tone: 'neutral' };
  }
  return { label: 'Đang áp dụng', tone: 'occupied' };
}

function isEffectiveOnDate(
  validFrom: string,
  validTo: string | null,
  targetIso: string,
): boolean {
  return validFrom <= targetIso && (validTo === null || validTo >= targetIso);
}

function formatEffectiveRange(validFrom: string, validTo: string | null): string {
  const fromLabel = formatIsoDateToDisplay(validFrom);
  const toLabel = validTo ? formatIsoDateToDisplay(validTo) : 'Không giới hạn';
  return `${fromLabel} → ${toLabel}`;
}

function formatTierPriceSummary(
  tiers: readonly TariffTierSampleItem[],
  unit: string,
): { primary: string; detail: string } {
  if (tiers.length === 0) {
    return {
      primary: 'Chưa có bậc giá',
      detail: 'Cần bổ sung ít nhất 1 bậc từ 0.',
    };
  }
  const prices = tiers.map((tier) => tier.unitPriceVnd);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  if (minPrice === maxPrice) {
    return {
      primary: `${formatVnd(minPrice)}/${unit}`,
      detail: tiers.length === 1 ? 'Đồng giá toàn khung' : `${tiers.length} bậc`,
    };
  }
  return {
    primary: `${formatVnd(minPrice)} – ${formatVnd(maxPrice)}/${unit}`,
    detail: `${tiers.length} bậc theo ${unit}`,
  };
}

function findPrimaryPlan(
  plans: readonly TariffPlanSampleItem[],
  utility: TariffPlanSampleItem['utility'],
  todayIso: string,
): TariffPlanSampleItem | null {
  const matching = plans.filter((plan) => plan.utility === utility);
  const current = matching.find((plan) =>
    isEffectiveOnDate(plan.validFrom, plan.validTo, todayIso),
  );
  if (current) {
    return current;
  }
  const upcoming = [...matching]
    .filter((plan) => plan.validFrom > todayIso)
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  if (upcoming[0]) {
    return upcoming[0];
  }
  const latest = [...matching].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  return latest[0] ?? null;
}

function findDisplayRate(
  rates: readonly ServiceRateSampleItem[],
  todayIso: string,
): { rate: ServiceRateSampleItem | null; isCurrent: boolean } {
  const current = rates.find((rate) =>
    isEffectiveOnDate(rate.validFrom, rate.validTo, todayIso),
  );
  if (current) {
    return { rate: current, isCurrent: true };
  }
  const upcoming = [...rates]
    .filter((rate) => rate.validFrom > todayIso)
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  if (upcoming[0]) {
    return { rate: upcoming[0], isCurrent: false };
  }
  const latest = [...rates].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  return { rate: latest[0] ?? null, isCurrent: false };
}

export interface PricingManagementPanelProps {
  onFeedback: (message: string) => void;
}

export function PricingManagementPanel({ onFeedback }: PricingManagementPanelProps) {
  const {
    tariffPlans,
    tariffTiers,
    services,
    serviceRates,
    deleteTariffPlan,
    updateService,
    deleteService,
  } = useAdminSampleStore();

  const todayIso = getCurrentIsoDate();

  const [utilityFilter, setUtilityFilter] = React.useState<UtilityFilter>('all');
  const [serviceFilter, setServiceFilter] = React.useState<ServiceStatusFilter>('all');

  const [planDialogOpen, setPlanDialogOpen] = React.useState(false);
  const [editingPlanId, setEditingPlanId] = React.useState<string | null>(null);
  const [presetVersionFromPlanId, setPresetVersionFromPlanId] = React.useState<string | null>(
    null,
  );
  const [tiersSheetPlanId, setTiersSheetPlanId] = React.useState<string | null>(null);
  const [confirmDeletePlan, setConfirmDeletePlan] = React.useState<TariffPlanSampleItem | null>(
    null,
  );

  const [serviceDialogOpen, setServiceDialogOpen] = React.useState(false);
  const [editingServiceId, setEditingServiceId] = React.useState<string | null>(null);
  const [ratesSheetServiceId, setRatesSheetServiceId] = React.useState<string | null>(null);
  const [confirmDeleteService, setConfirmDeleteService] =
    React.useState<ServiceSampleItem | null>(null);

  const tiersByPlanId = React.useMemo(() => {
    const map = new Map<string, TariffTierSampleItem[]>();
    for (const tier of tariffTiers) {
      const list = map.get(tier.tariffPlanId) ?? [];
      list.push(tier);
      map.set(tier.tariffPlanId, list);
    }
    for (const [planId, list] of map.entries()) {
      map.set(
        planId,
        [...list].sort((a, b) => a.position - b.position),
      );
    }
    return map;
  }, [tariffTiers]);

  const ratesByServiceId = React.useMemo(() => {
    const map = new Map<string, ServiceRateSampleItem[]>();
    for (const rate of serviceRates) {
      const list = map.get(rate.serviceId) ?? [];
      list.push(rate);
      map.set(rate.serviceId, list);
    }
    for (const [serviceId, list] of map.entries()) {
      map.set(
        serviceId,
        [...list].sort((a, b) => b.validFrom.localeCompare(a.validFrom)),
      );
    }
    return map;
  }, [serviceRates]);

  const editingPlan = React.useMemo(
    () => tariffPlans.find((plan) => plan.id === editingPlanId) ?? null,
    [tariffPlans, editingPlanId],
  );
  const presetVersionFromPlan = React.useMemo(
    () => tariffPlans.find((plan) => plan.id === presetVersionFromPlanId) ?? null,
    [tariffPlans, presetVersionFromPlanId],
  );
  const tiersSheetPlan = React.useMemo(
    () => tariffPlans.find((plan) => plan.id === tiersSheetPlanId) ?? null,
    [tariffPlans, tiersSheetPlanId],
  );

  const editingService = React.useMemo(
    () => services.find((service) => service.id === editingServiceId) ?? null,
    [services, editingServiceId],
  );
  const ratesSheetService = React.useMemo(
    () => services.find((service) => service.id === ratesSheetServiceId) ?? null,
    [services, ratesSheetServiceId],
  );

  const sortedPlans = React.useMemo(
    () =>
      [...tariffPlans].sort((a, b) => {
        if (a.utility !== b.utility) {
          return a.utility.localeCompare(b.utility);
        }
        return b.validFrom.localeCompare(a.validFrom);
      }),
    [tariffPlans],
  );

  const filteredPlans = React.useMemo(
    () =>
      utilityFilter === 'all'
        ? sortedPlans
        : sortedPlans.filter((plan) => plan.utility === utilityFilter),
    [sortedPlans, utilityFilter],
  );

  const sortedServices = React.useMemo(
    () =>
      [...services].sort((a, b) => {
        if (a.active !== b.active) {
          return a.active ? -1 : 1;
        }
        return a.code.localeCompare(b.code);
      }),
    [services],
  );

  const filteredServices = React.useMemo(() => {
    if (serviceFilter === 'active') {
      return sortedServices.filter((service) => service.active);
    }
    if (serviceFilter === 'inactive') {
      return sortedServices.filter((service) => !service.active);
    }
    return sortedServices;
  }, [sortedServices, serviceFilter]);

  const {
    currentPage: planPage,
    totalPages: planTotalPages,
    totalItems: planTotalItems,
    startIndex: planStartIndex,
    endIndex: planEndIndex,
    pageItems: pagedPlans,
    setPage: setPlanPage,
  } = usePagination(filteredPlans, 6);

  const {
    currentPage: servicePage,
    totalPages: serviceTotalPages,
    totalItems: serviceTotalItems,
    startIndex: serviceStartIndex,
    endIndex: serviceEndIndex,
    pageItems: pagedServices,
    setPage: setServicePage,
  } = usePagination(filteredServices, 6);

  const primaryElectricPlan = React.useMemo(
    () => findPrimaryPlan(tariffPlans, 'electricity', todayIso),
    [tariffPlans, todayIso],
  );
  const primaryWaterPlan = React.useMemo(
    () => findPrimaryPlan(tariffPlans, 'water', todayIso),
    [tariffPlans, todayIso],
  );

  const electricSummary = React.useMemo(
    () =>
      formatTierPriceSummary(
        primaryElectricPlan ? (tiersByPlanId.get(primaryElectricPlan.id) ?? []) : [],
        'kWh',
      ),
    [primaryElectricPlan, tiersByPlanId],
  );
  const waterSummary = React.useMemo(
    () =>
      formatTierPriceSummary(
        primaryWaterPlan ? (tiersByPlanId.get(primaryWaterPlan.id) ?? []) : [],
        'm³',
      ),
    [primaryWaterPlan, tiersByPlanId],
  );

  const activeServicesCount = React.useMemo(
    () => services.filter((service) => service.active).length,
    [services],
  );
  const configuredRateServicesCount = React.useMemo(
    () =>
      services.filter((service) => {
        if (!service.active) return false;
        const rates = ratesByServiceId.get(service.id) ?? [];
        return rates.some((rate) => isEffectiveOnDate(rate.validFrom, rate.validTo, todayIso));
      }).length,
    [services, ratesByServiceId, todayIso],
  );

  const openCreatePlanDialog = () => {
    setEditingPlanId(null);
    setPresetVersionFromPlanId(null);
    setPlanDialogOpen(true);
  };

  const openEditPlanDialog = (plan: TariffPlanSampleItem) => {
    setEditingPlanId(plan.id);
    setPresetVersionFromPlanId(null);
    setPlanDialogOpen(true);
  };

  const openNewVersionPlanDialog = (sourcePlan: TariffPlanSampleItem) => {
    setEditingPlanId(null);
    setPresetVersionFromPlanId(sourcePlan.id);
    setPlanDialogOpen(true);
  };

  const handleConfirmDeletePlan = () => {
    if (!confirmDeletePlan) return;
    const result = deleteTariffPlan(confirmDeletePlan.id);
    onFeedback(
      result.ok ? `Đã xóa biểu giá "${confirmDeletePlan.name}".` : result.error,
    );
    setConfirmDeletePlan(null);
  };

  const handleToggleServiceActive = (service: ServiceSampleItem) => {
    const result = updateService(service.id, {
      code: service.code,
      name: service.name,
      billingBasis: service.billingBasis,
      active: !service.active,
    });
    onFeedback(
      result.ok
        ? result.data.active
          ? `Đã bật cung cấp dịch vụ "${result.data.name}".`
          : `Đã tạm ngừng dịch vụ "${result.data.name}".`
        : result.error,
    );
  };

  const handleConfirmDeleteService = () => {
    if (!confirmDeleteService) return;
    const result = deleteService(confirmDeleteService.id);
    onFeedback(
      result.ok
        ? `Đã xóa dịch vụ "${confirmDeleteService.name}" (${confirmDeleteService.code}).`
        : result.error,
    );
    setConfirmDeleteService(null);
  };

  return (
    <div className="space-y-5">
      <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-xs text-muted-foreground">Đơn giá điện hiện hành</div>
          <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
            {primaryElectricPlan ? electricSummary.primary : 'Chưa cấu hình'}
          </div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            {primaryElectricPlan ? primaryElectricPlan.name : 'Chưa có biểu giá điện'}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-xs text-muted-foreground">Đơn giá nước hiện hành</div>
          <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
            {primaryWaterPlan ? waterSummary.primary : 'Chưa cấu hình'}
          </div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            {primaryWaterPlan ? primaryWaterPlan.name : 'Chưa có biểu giá nước'}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-xs text-muted-foreground">Dịch vụ định kỳ</div>
          <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
            {activeServicesCount}/{services.length} đang cung cấp
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {configuredRateServicesCount}/{activeServicesCount} dịch vụ có giá hiệu lực hôm nay
          </div>
        </div>
      </div>

      <Card className="gap-0 py-0 shadow-none">
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="text-base">Biểu giá điện & nước theo thời hiệu</CardTitle>
          <CardDescription>
            Không trùng khoảng thời hiệu theo từng tiện ích. Biểu giá đã xuất hóa đơn bị khóa — dùng nút Tạo phiên bản mới để điều chỉnh.
          </CardDescription>
          <CardAction className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Lọc loại tiện ích"
              className="inline-flex h-8 items-center rounded-md border border-border bg-muted/60 p-0.5"
            >
              {UTILITY_FILTER_OPTIONS.map((option) => {
                const selected = utilityFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setUtilityFilter(option.value);
                      setPlanPage(1);
                    }}
                    className={cn(
                      'rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <Button type="button" size="sm" onClick={openCreatePlanDialog}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Tạo biểu giá mới
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="px-0 pt-0">
          <Table aria-label="Bảng biểu giá điện và nước theo thời hiệu">
            <TableHeader>
              <TableRow>
                <TableHead className="px-5">Biểu giá</TableHead>
                <TableHead>Tiện ích</TableHead>
                <TableHead>Phương thức</TableHead>
                <TableHead>Khoảng thời hiệu</TableHead>
                <TableHead className="text-right">Đơn giá</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="px-5 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedPlans.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="px-5 py-8 text-center text-sm text-muted-foreground"
                  >
                    Không có biểu giá phù hợp với bộ lọc hiện tại.
                  </TableCell>
                </TableRow>
              ) : (
                pagedPlans.map((plan) => {
                  const tiers = tiersByPlanId.get(plan.id) ?? [];
                  const unit = UTILITY_UNITS[plan.utility];
                  const tierSummary = formatTierPriceSummary(tiers, unit);
                  const statusMeta = getEffectiveStatusMeta(
                    plan.validFrom,
                    plan.validTo,
                    todayIso,
                  );

                  return (
                    <TableRow key={plan.id}>
                      <TableCell className="px-5 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => setTiersSheetPlanId(plan.id)}
                          className="text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:underline"
                        >
                          {plan.name}
                        </button>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span>v{plan.version}</span>
                          <span>·</span>
                          {plan.usedOnIssuedInvoice ? (
                            <span className="inline-flex items-center gap-1">
                              <Lock aria-hidden="true" className="size-3" />
                              Đã khóa (đã dùng hóa đơn)
                            </span>
                          ) : (
                            <span>Cho phép sửa bậc giá</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-top">
                        {UTILITY_LABELS[plan.utility]}
                      </TableCell>
                      <TableCell className="py-3 align-top text-muted-foreground">
                        {plan.pricingMethod === 'fixed'
                          ? 'Cố định [0, ∞)'
                          : `Bậc thang (${tiers.length} bậc)`}
                      </TableCell>
                      <TableCell className="py-3 align-top text-muted-foreground tabular-nums">
                        {formatEffectiveRange(plan.validFrom, plan.validTo)}
                      </TableCell>
                      <TableCell className="py-3 text-right align-top tabular-nums">
                        <div className="font-semibold text-foreground">
                          {tierSummary.primary}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {tierSummary.detail}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-top">
                        <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                      </TableCell>
                      <TableCell className="px-5 py-3 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setTiersSheetPlanId(plan.id)}
                          >
                            <Layers data-icon="inline-start" aria-hidden="true" />
                            Bậc giá
                          </Button>

                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thêm thao tác cho ${plan.name}`}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>{plan.name}</DropdownMenuLabel>
                                <DropdownMenuItem
                                  textValue="Tạo phiên bản thời hiệu mới"
                                  onAction={() => openNewVersionPlanDialog(plan)}
                                >
                                  <CopyPlus />
                                  Tạo phiên bản thời hiệu mới
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  textValue="Sửa thông tin biểu giá"
                                  isDisabled={plan.usedOnIssuedInvoice}
                                  onAction={() => openEditPlanDialog(plan)}
                                >
                                  <Edit3 />
                                  {plan.usedOnIssuedInvoice
                                    ? 'Đã khóa sửa (đã dùng hóa đơn)'
                                    : 'Sửa thông tin biểu giá'}
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                              <DropdownMenuSeparator />
                              <DropdownMenuGroup>
                                <DropdownMenuItem
                                  textValue="Xóa biểu giá"
                                  variant="destructive"
                                  isDisabled={plan.usedOnIssuedInvoice}
                                  onAction={() => setConfirmDeletePlan(plan)}
                                >
                                  <Trash2 />
                                  Xóa biểu giá
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          {planTotalPages > 1 && (
            <div className="border-t border-border px-5 py-3">
              <TablePagination
                currentPage={planPage}
                totalPages={planTotalPages}
                totalItems={planTotalItems}
                startIndex={planStartIndex}
                endIndex={planEndIndex}
                itemLabel="biểu giá"
                onPageChange={setPlanPage}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 py-0 shadow-none">
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="text-base">Danh mục dịch vụ & mức giá theo thời hiệu</CardTitle>
          <CardDescription>
            Bật hoặc tắt nhanh trạng thái cung cấp; bấm Mức giá để xem hoặc thêm mốc thời hiệu mới cho từng dịch vụ.
          </CardDescription>
          <CardAction className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Lọc trạng thái dịch vụ"
              className="inline-flex h-8 items-center rounded-md border border-border bg-muted/60 p-0.5"
            >
              {SERVICE_FILTER_OPTIONS.map((option) => {
                const selected = serviceFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setServiceFilter(option.value);
                      setServicePage(1);
                    }}
                    className={cn(
                      'rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingServiceId(null);
                setServiceDialogOpen(true);
              }}
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm dịch vụ
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="px-0 pt-0">
          <Table aria-label="Bảng danh mục dịch vụ và mức giá">
            <TableHeader>
              <TableRow>
                <TableHead className="px-5">Mã DV</TableHead>
                <TableHead>Tên dịch vụ</TableHead>
                <TableHead>Cơ sở tính</TableHead>
                <TableHead className="text-right">Mức giá theo thời hiệu</TableHead>
                <TableHead>Cung cấp</TableHead>
                <TableHead className="px-5 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedServices.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="px-5 py-8 text-center text-sm text-muted-foreground"
                  >
                    Không có dịch vụ phù hợp với bộ lọc hiện tại.
                  </TableCell>
                </TableRow>
              ) : (
                pagedServices.map((service) => {
                  const rates = ratesByServiceId.get(service.id) ?? [];
                  const { rate: displayRate, isCurrent } = findDisplayRate(rates, todayIso);
                  const hasUsedRate = rates.some((rate) => rate.usedOnIssuedInvoice);
                  const cannotDelete = service.referencedByContract || hasUsedRate;
                  const serviceUnitLabel = BILLING_BASIS_UNITS[service.billingBasis];

                  return (
                    <TableRow key={service.id}>
                      <TableCell className="px-5 py-3 align-top font-mono text-xs text-muted-foreground">
                        {service.code}
                      </TableCell>
                      <TableCell className="py-3 align-top">
                        <button
                          type="button"
                          onClick={() => setRatesSheetServiceId(service.id)}
                          className="text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:underline"
                        >
                          {service.name}
                        </button>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Đơn vị: {serviceUnitLabel} · {rates.length} mốc giá
                          {service.referencedByContract ? ' · Đang gắn hợp đồng' : ''}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-top">
                        {BILLING_BASIS_LABELS[service.billingBasis]}
                      </TableCell>
                      <TableCell className="py-3 text-right align-top tabular-nums">
                        {displayRate ? (
                          <>
                            <div className="font-semibold text-foreground">
                              {formatVnd(displayRate.amountVnd)}/{serviceUnitLabel}
                            </div>
                            <div className="mt-0.5 text-xs text-muted-foreground">
                              {isCurrent ? 'Áp dụng: ' : 'Mốc gần nhất: '}
                              {formatEffectiveRange(
                                displayRate.validFrom,
                                displayRate.validTo,
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Chưa cấu hình mức giá
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="py-3 align-top">
                        <div className="inline-flex items-center gap-2">
                          <Switch
                            checked={service.active}
                            onCheckedChange={() => handleToggleServiceActive(service)}
                            aria-label={
                              service.active
                                ? `Tạm ngừng dịch vụ ${service.name}`
                                : `Kích hoạt lại dịch vụ ${service.name}`
                            }
                          />
                          <span
                            className={cn(
                              'text-xs',
                              service.active ? 'text-foreground' : 'text-muted-foreground',
                            )}
                          >
                            {service.active ? 'Đang bật' : 'Tạm ngừng'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-5 py-3 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setRatesSheetServiceId(service.id)}
                          >
                            <ReceiptText data-icon="inline-start" aria-hidden="true" />
                            Mức giá
                          </Button>

                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thêm thao tác cho dịch vụ ${service.name}`}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>{service.code}</DropdownMenuLabel>
                                <DropdownMenuItem
                                  textValue="Sửa thông tin dịch vụ"
                                  onAction={() => {
                                    setEditingServiceId(service.id);
                                    setServiceDialogOpen(true);
                                  }}
                                >
                                  <Edit3 />
                                  Sửa thông tin dịch vụ
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                              <DropdownMenuSeparator />
                              <DropdownMenuGroup>
                                <DropdownMenuItem
                                  textValue="Xóa dịch vụ"
                                  variant="destructive"
                                  isDisabled={cannotDelete}
                                  onAction={() => setConfirmDeleteService(service)}
                                >
                                  <Trash2 />
                                  {cannotDelete
                                    ? 'Không thể xóa (đang được tham chiếu)'
                                    : 'Xóa dịch vụ'}
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          {serviceTotalPages > 1 && (
            <div className="border-t border-border px-5 py-3">
              <TablePagination
                currentPage={servicePage}
                totalPages={serviceTotalPages}
                totalItems={serviceTotalItems}
                startIndex={serviceStartIndex}
                endIndex={serviceEndIndex}
                itemLabel="dịch vụ"
                onPageChange={setServicePage}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <TariffPlanDialog
        open={planDialogOpen}
        onOpenChange={(open) => {
          setPlanDialogOpen(open);
          if (!open) {
            setEditingPlanId(null);
            setPresetVersionFromPlanId(null);
          }
        }}
        editingPlan={editingPlan}
        presetVersionFromPlan={presetVersionFromPlan}
        onSaved={(plan, message, shouldOpenTiers) => {
          onFeedback(message);
          if (shouldOpenTiers) {
            setTiersSheetPlanId(plan.id);
          }
        }}
      />

      <TariffTiersSheet
        plan={tiersSheetPlan}
        open={tiersSheetPlan !== null}
        onOpenChange={(open) => {
          if (!open) setTiersSheetPlanId(null);
        }}
        onCreateNewVersion={(plan) => {
          setTiersSheetPlanId(null);
          openNewVersionPlanDialog(plan);
        }}
      />

      <ServiceDialog
        open={serviceDialogOpen}
        onOpenChange={(open) => {
          setServiceDialogOpen(open);
          if (!open) {
            setEditingServiceId(null);
          }
        }}
        editingService={editingService}
        onSaved={(_service, message) => {
          onFeedback(message);
        }}
      />

      <ServiceRatesSheet
        service={ratesSheetService}
        open={ratesSheetService !== null}
        onOpenChange={(open) => {
          if (!open) setRatesSheetServiceId(null);
        }}
      />

      <AlertDialog
        open={confirmDeletePlan !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeletePlan(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa biểu giá chưa phát hành?</AlertDialogTitle>
            <AlertDialogDescription>
              Biểu giá <strong>{confirmDeletePlan?.name}</strong> và toàn bộ bậc giá bên trong sẽ bị xóa khỏi cấu hình. Hành động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeletePlan}>
              Xóa biểu giá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirmDeleteService !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteService(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa dịch vụ?</AlertDialogTitle>
            <AlertDialogDescription>
              Dịch vụ <strong>{confirmDeleteService?.name}</strong> ({confirmDeleteService?.code}) chưa gắn hợp đồng và chưa dùng trên hóa đơn sẽ bị xóa vĩnh viễn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeleteService}>
              Xóa dịch vụ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
