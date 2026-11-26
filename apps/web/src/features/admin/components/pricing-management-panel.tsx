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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ServiceDialog } from '@/features/admin/components/service-dialog';
import { ServiceRatesSheet } from '@/features/admin/components/service-rates-sheet';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import { TariffPlanDialog } from '@/features/admin/components/tariff-plan-dialog';
import { TariffTiersSheet } from '@/features/admin/components/tariff-tiers-sheet';
import {
  formatIsoDateToDisplay,
  formatVnd,
  getCurrentIsoDate,
} from '@/features/admin/lib/format';
import {
  type ApiServiceBillingBasis,
  type ApiServiceItem,
  type ApiTariffPlan,
  deleteServiceApi,
  deleteTariffPlanApi,
  updateServiceApi,
} from '@/features/admin/lib/settings-api';

type UtilityFilter = 'all' | 'electricity' | 'water';
type ServiceStatusFilter = 'all' | 'active' | 'inactive';

const BILLING_BASIS_LABELS: Record<ApiServiceBillingBasis, string> = {
  per_room: 'Theo phòng',
  per_resident: 'Theo nhân khẩu',
  per_vehicle: 'Theo phương tiện',
};

const UTILITY_LABELS: Record<ApiTariffPlan['utility'], string> = {
  electricity: 'Điện',
  water: 'Nước',
};

const UTILITY_UNITS: Record<ApiTariffPlan['utility'], string> = {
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

function summarizePlanPrice(plan: ApiTariffPlan): string {
  const unit = UTILITY_UNITS[plan.utility];
  const sorted = [...plan.tiers].sort((a, b) => a.position - b.position);
  if (sorted.length === 0) return 'Chưa có bậc';
  if (plan.pricingMethod === 'fixed' || sorted.length === 1) {
    return `${formatVnd(sorted[0]!.unitPriceVnd)} / ${unit}`;
  }
  const min = Math.min(...sorted.map((t) => t.unitPriceVnd));
  const max = Math.max(...sorted.map((t) => t.unitPriceVnd));
  return `${formatVnd(min)} – ${formatVnd(max)} / ${unit}`;
}

function getCurrentServiceRate(service: ApiServiceItem, todayIso: string): number | null {
  const active = service.rates.find(
    (r) => r.validFrom <= todayIso && (r.validTo === null || r.validTo >= todayIso),
  );
  if (active) return active.amountVnd;
  return service.rates[0]?.amountVnd ?? null;
}

export interface PricingManagementPanelProps {
  tariffPlans: readonly ApiTariffPlan[];
  services: readonly ApiServiceItem[];
  canManage: boolean;
  isLoading: boolean;
  onReload: () => Promise<void>;
}

export function PricingManagementPanel({
  tariffPlans,
  services,
  canManage,
  isLoading,
  onReload,
}: PricingManagementPanelProps) {
  const todayIso = getCurrentIsoDate();

  const [utilityFilter, setUtilityFilter] = React.useState<UtilityFilter>('all');
  const [serviceFilter, setServiceFilter] = React.useState<ServiceStatusFilter>('all');

  const [tariffDialogOpen, setTariffDialogOpen] = React.useState(false);
  const [editingPlan, setEditingPlan] = React.useState<ApiTariffPlan | null>(null);
  const [presetVersionPlan, setPresetVersionPlan] =
    React.useState<ApiTariffPlan | null>(null);
  const [tiersSheetPlanId, setTiersSheetPlanId] = React.useState<string | null>(null);
  const [deletePlanTarget, setDeletePlanTarget] = React.useState<ApiTariffPlan | null>(
    null,
  );
  const [isDeletingPlan, setIsDeletingPlan] = React.useState(false);

  const [serviceDialogOpen, setServiceDialogOpen] = React.useState(false);
  const [editingService, setEditingService] = React.useState<ApiServiceItem | null>(
    null,
  );
  const [ratesSheetServiceId, setRatesSheetServiceId] = React.useState<string | null>(
    null,
  );
  const [togglingServiceId, setTogglingServiceId] = React.useState<string | null>(null);
  const [deleteServiceTarget, setDeleteServiceTarget] =
    React.useState<ApiServiceItem | null>(null);
  const [isDeletingService, setIsDeletingService] = React.useState(false);

  const filteredPlans = React.useMemo(
    () =>
      tariffPlans.filter(
        (plan) => utilityFilter === 'all' || plan.utility === utilityFilter,
      ),
    [tariffPlans, utilityFilter],
  );

  const filteredServices = React.useMemo(
    () =>
      services.filter((service) => {
        if (serviceFilter === 'active') return service.active;
        if (serviceFilter === 'inactive') return !service.active;
        return true;
      }),
    [services, serviceFilter],
  );

  const plansPagination = usePagination(filteredPlans, 8);
  const servicesPagination = usePagination(filteredServices, 8);

  const tiersSheetPlan = React.useMemo(
    () => tariffPlans.find((p) => p.id === tiersSheetPlanId) ?? null,
    [tariffPlans, tiersSheetPlanId],
  );

  const ratesSheetService = React.useMemo(
    () => services.find((s) => s.id === ratesSheetServiceId) ?? null,
    [services, ratesSheetServiceId],
  );

  const handleToggleServiceActive = async (
    service: ApiServiceItem,
    nextActive: boolean,
  ) => {
    if (!canManage || togglingServiceId) return;
    setTogglingServiceId(service.id);
    try {
      await updateServiceApi(service.id, { active: nextActive }, service.etag);
      toast.add({
        type: 'success',
        title: nextActive ? 'Đã bật cung cấp dịch vụ' : 'Đã tạm ngừng dịch vụ',
        description: service.name,
      });
      await onReload();
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không cập nhật được trạng thái dịch vụ',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
    } finally {
      setTogglingServiceId(null);
    }
  };

  const handleConfirmDeletePlan = async () => {
    if (!deletePlanTarget || isDeletingPlan) return;
    const target = deletePlanTarget;
    setIsDeletingPlan(true);
    try {
      await deleteTariffPlanApi(target.id, target.etag);
      toast.add({
        type: 'info',
        title: 'Đã xóa biểu giá',
        description: target.name,
      });
      setDeletePlanTarget(null);
      await onReload();
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể xóa biểu giá',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
      setDeletePlanTarget(null);
    } finally {
      setIsDeletingPlan(false);
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!deleteServiceTarget || isDeletingService) return;
    const target = deleteServiceTarget;
    setIsDeletingService(true);
    try {
      await deleteServiceApi(target.id, target.etag);
      toast.add({
        type: 'info',
        title: 'Đã xóa dịch vụ',
        description: target.name,
      });
      setDeleteServiceTarget(null);
      await onReload();
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể xóa dịch vụ',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
      setDeleteServiceTarget(null);
    } finally {
      setIsDeletingService(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="text-sm font-semibold text-foreground">
              Biểu giá điện &amp; nước
            </CardTitle>
            <ToggleGroup
              variant="outline"
              size="sm"
              spacing={0}
              value={[utilityFilter]}
              onValueChange={(values) => {
                setUtilityFilter((values[0] as UtilityFilter | undefined) ?? 'all');
                plansPagination.setPage(1);
              }}
            >
              <ToggleGroupItem value="all" className="h-8 px-2.5 text-xs">
                Tất cả
              </ToggleGroupItem>
              <ToggleGroupItem value="electricity" className="h-8 px-2.5 text-xs">
                Điện
              </ToggleGroupItem>
              <ToggleGroupItem value="water" className="h-8 px-2.5 text-xs">
                Nước
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {canManage && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingPlan(null);
                setPresetVersionPlan(null);
                setTariffDialogOpen(true);
              }}
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm biểu giá
            </Button>
          )}
        </CardHeader>

        <CardContent className="px-5 py-0">
          {isLoading ? (
            <div className="space-y-3 py-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="grid grid-cols-6 items-center gap-4">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="ml-auto h-7 w-7" />
                </div>
              ))}
            </div>
          ) : plansPagination.pageItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-foreground">
                Chưa có biểu giá điện/nước
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tạo biểu giá cố định hoặc bậc thang để hệ thống tự tính tiền hóa đơn.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-0">Biểu giá</TableHead>
                    <TableHead>Tiện ích</TableHead>
                    <TableHead>Đơn giá</TableHead>
                    <TableHead>Thời hiệu</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="w-12 pr-0 text-right">
                      <span className="sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plansPagination.pageItems.map((plan) => {
                    const statusMeta = getEffectiveStatusMeta(
                      plan.validFrom,
                      plan.validTo,
                      todayIso,
                    );
                    return (
                      <TableRow
                        key={plan.id}
                        className="cursor-pointer"
                        onClick={() => setTiersSheetPlanId(plan.id)}
                      >
                        <TableCell className="pl-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">
                              {plan.name}
                            </span>
                            {plan.usedOnIssuedInvoice && (
                              <Lock
                                className="size-3.5 text-muted-foreground"
                                aria-label="Đã áp dụng trên hóa đơn phát hành"
                              />
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {plan.pricingMethod === 'fixed'
                              ? 'Giá cố định'
                              : `Bậc thang (${plan.tiers.length} bậc)`}{' '}
                            · v{plan.version}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{UTILITY_LABELS[plan.utility]}</Badge>
                        </TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {summarizePlanPrice(plan)}
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {formatIsoDateToDisplay(plan.validFrom)} →{' '}
                          {plan.validTo ? formatIsoDateToDisplay(plan.validTo) : '∞'}
                        </TableCell>
                        <TableCell>
                          <StatusIndicator
                            label={statusMeta.label}
                            tone={statusMeta.tone}
                          />
                        </TableCell>
                        <TableCell
                          className="pr-0 text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thao tác biểu giá ${plan.name}`}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuItem
                                onAction={() => setTiersSheetPlanId(plan.id)}
                              >
                                <Layers aria-hidden="true" />
                                Xem / cấu hình bậc giá
                              </DropdownMenuItem>
                              {canManage && !plan.usedOnIssuedInvoice && (
                                <DropdownMenuItem
                                  onAction={() => {
                                    setPresetVersionPlan(null);
                                    setEditingPlan(plan);
                                    setTariffDialogOpen(true);
                                  }}
                                >
                                  <Edit3 aria-hidden="true" />
                                  Chỉnh sửa thông tin
                                </DropdownMenuItem>
                              )}
                              {canManage && (
                                <DropdownMenuItem
                                  onAction={() => {
                                    setEditingPlan(null);
                                    setPresetVersionPlan(plan);
                                    setTariffDialogOpen(true);
                                  }}
                                >
                                  <CopyPlus aria-hidden="true" />
                                  Tạo phiên bản mới
                                </DropdownMenuItem>
                              )}
                              {canManage && !plan.usedOnIssuedInvoice && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onAction={() => setDeletePlanTarget(plan)}
                                  >
                                    <Trash2 aria-hidden="true" />
                                    Xóa biểu giá
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className="pb-4">
                <TablePagination
                  currentPage={plansPagination.currentPage}
                  totalPages={plansPagination.totalPages}
                  totalItems={plansPagination.totalItems}
                  startIndex={plansPagination.startIndex}
                  endIndex={plansPagination.endIndex}
                  itemLabel="biểu giá"
                  onPageChange={plansPagination.setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="text-sm font-semibold text-foreground">
              Danh mục dịch vụ
            </CardTitle>
            <ToggleGroup
              variant="outline"
              size="sm"
              spacing={0}
              value={[serviceFilter]}
              onValueChange={(values) => {
                setServiceFilter(
                  (values[0] as ServiceStatusFilter | undefined) ?? 'all',
                );
                servicesPagination.setPage(1);
              }}
            >
              <ToggleGroupItem value="all" className="h-8 px-2.5 text-xs">
                Tất cả
              </ToggleGroupItem>
              <ToggleGroupItem value="active" className="h-8 px-2.5 text-xs">
                Đang cung cấp
              </ToggleGroupItem>
              <ToggleGroupItem value="inactive" className="h-8 px-2.5 text-xs">
                Tạm ngừng
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingService(null);
                setServiceDialogOpen(true);
              }}
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              Thêm dịch vụ
            </Button>
          )}
        </CardHeader>

        <CardContent className="px-5 py-0">
          {isLoading ? (
            <div className="space-y-3 py-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="grid grid-cols-6 items-center gap-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-5 w-10" />
                  <Skeleton className="ml-auto h-7 w-7" />
                </div>
              ))}
            </div>
          ) : servicesPagination.pageItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-foreground">Chưa có dịch vụ nào</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Thêm các dịch vụ như Internet, gửi xe, vệ sinh theo phòng hoặc nhân khẩu.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-0">Dịch vụ</TableHead>
                    <TableHead>Mã</TableHead>
                    <TableHead>Đơn vị tính</TableHead>
                    <TableHead className="text-right">Đơn giá hiện hành</TableHead>
                    <TableHead>Cung cấp</TableHead>
                    <TableHead className="w-12 pr-0 text-right">
                      <span className="sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {servicesPagination.pageItems.map((service) => {
                    const currentRate = getCurrentServiceRate(service, todayIso);
                    const hasUsedRate = service.rates.some((r) => r.usedOnIssuedInvoice);
                    return (
                      <TableRow
                        key={service.id}
                        className="cursor-pointer"
                        onClick={() => setRatesSheetServiceId(service.id)}
                      >
                        <TableCell className="pl-0 font-medium text-foreground">
                          {service.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{service.code}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {BILLING_BASIS_LABELS[service.billingBasis]}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {currentRate !== null ? formatVnd(currentRate) : '—'}
                        </TableCell>
                        <TableCell onClick={(event) => event.stopPropagation()}>
                          {canManage ? (
                            <Switch
                              size="sm"
                              checked={service.active}
                              disabled={togglingServiceId === service.id}
                              onCheckedChange={(checked) =>
                                void handleToggleServiceActive(service, checked)
                              }
                              aria-label={`Bật hoặc tắt dịch vụ ${service.name}`}
                            />
                          ) : (
                            <StatusIndicator
                              label={service.active ? 'Đang cung cấp' : 'Tạm ngừng'}
                              tone={service.active ? 'occupied' : 'neutral'}
                            />
                          )}
                        </TableCell>
                        <TableCell
                          className="pr-0 text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thao tác dịch vụ ${service.name}`}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuItem
                                onAction={() => setRatesSheetServiceId(service.id)}
                              >
                                <ReceiptText aria-hidden="true" />
                                Lịch sử &amp; thêm đơn giá
                              </DropdownMenuItem>
                              {canManage && (
                                <DropdownMenuItem
                                  onAction={() => {
                                    setEditingService(service);
                                    setServiceDialogOpen(true);
                                  }}
                                >
                                  <Edit3 aria-hidden="true" />
                                  Chỉnh sửa dịch vụ
                                </DropdownMenuItem>
                              )}
                              {canManage && !hasUsedRate && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onAction={() => setDeleteServiceTarget(service)}
                                  >
                                    <Trash2 aria-hidden="true" />
                                    Xóa dịch vụ
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className="pb-4">
                <TablePagination
                  currentPage={servicesPagination.currentPage}
                  totalPages={servicesPagination.totalPages}
                  totalItems={servicesPagination.totalItems}
                  startIndex={servicesPagination.startIndex}
                  endIndex={servicesPagination.endIndex}
                  itemLabel="dịch vụ"
                  onPageChange={servicesPagination.setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <TariffPlanDialog
        open={tariffDialogOpen}
        onOpenChange={setTariffDialogOpen}
        editingPlan={editingPlan}
        presetVersionFromPlan={presetVersionPlan}
        onSaved={(plan, message, shouldOpenTiers) => {
          toast.add({ type: 'success', title: message });
          void onReload().then(() => {
            if (shouldOpenTiers) setTiersSheetPlanId(plan.id);
          });
        }}
      />

      <TariffTiersSheet
        plan={tiersSheetPlan}
        open={tiersSheetPlan !== null}
        canManage={canManage}
        onOpenChange={(open) => {
          if (!open) setTiersSheetPlanId(null);
        }}
        onCreateNewVersion={(plan) => {
          setEditingPlan(null);
          setPresetVersionPlan(plan);
          setTariffDialogOpen(true);
        }}
        onSaved={() => {
          void onReload();
        }}
      />

      <ServiceDialog
        open={serviceDialogOpen}
        onOpenChange={setServiceDialogOpen}
        editingService={editingService}
        onSaved={(_service, message) => {
          toast.add({ type: 'success', title: message });
          void onReload();
        }}
      />

      <ServiceRatesSheet
        service={ratesSheetService}
        open={ratesSheetService !== null}
        canManage={canManage}
        onOpenChange={(open) => {
          if (!open) setRatesSheetServiceId(null);
        }}
        onChanged={() => {
          void onReload();
        }}
      />

      <AlertDialog
        open={deletePlanTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingPlan) setDeletePlanTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa biểu giá điện / nước?</AlertDialogTitle>
            <AlertDialogDescription>
              Xóa biểu giá{' '}
              <span className="font-medium text-foreground">
                {deletePlanTarget?.name}
              </span>
              . Thao tác này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingPlan}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeletingPlan}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmDeletePlan();
              }}
            >
              {isDeletingPlan && <Spinner data-icon="inline-start" aria-hidden="true" />}
              Xóa biểu giá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteServiceTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingService) setDeleteServiceTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa dịch vụ?</AlertDialogTitle>
            <AlertDialogDescription>
              Xóa dịch vụ{' '}
              <span className="font-medium text-foreground">
                {deleteServiceTarget?.name}
              </span>{' '}
              và toàn bộ mức giá chưa sử dụng kèm theo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingService}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeletingService}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmDeleteService();
              }}
            >
              {isDeletingService && (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              )}
              Xóa dịch vụ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
