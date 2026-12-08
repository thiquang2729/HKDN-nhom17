import * as React from 'react';
import {
  AlertCircle,
  Building2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Tags,
  Trash2,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { FloorDialog } from '@/features/admin/components/floor-dialog';
import { PricingManagementPanel } from '@/features/admin/components/pricing-management-panel';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import {
  type ApiFloorItem,
  type ApiPropertySettings,
  type ApiServiceItem,
  type ApiTariffPlan,
  deleteFloorApi,
  fetchFloorsApi,
  fetchPropertySettingsApi,
  fetchServicesApi,
  fetchTariffPlansApi,
  updatePropertySettingsApi,
} from '@/features/admin/lib/settings-api';

type SettingsTabKey = 'facility' | 'pricing';

const TIMEZONE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'Asia/Ho_Chi_Minh', label: 'Asia/Ho_Chi_Minh (GMT+7 — Việt Nam)' },
  { value: 'Asia/Bangkok', label: 'Asia/Bangkok (GMT+7)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (GMT+8)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
];

function formatSampleSchedulePreview(
  closeDayText: string,
  dueDaysText: string,
): string | null {
  const closeDay = Number.parseInt(closeDayText.trim(), 10);
  const dueDays = Number.parseInt(dueDaysText.trim(), 10);
  if (
    !Number.isSafeInteger(closeDay) ||
    closeDay < 1 ||
    closeDay > 28 ||
    !Number.isSafeInteger(dueDays) ||
    dueDays < 0 ||
    dueDays > 60
  ) {
    return null;
  }
  const now = new Date();
  const sampleClose = new Date(Date.UTC(now.getFullYear(), now.getMonth(), closeDay));
  const sampleDue = new Date(sampleClose.getTime() + dueDays * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const fmt = (d: Date) =>
    `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  return `Ví dụ kỳ này: chốt ngày ${fmt(sampleClose)} · hạn thanh toán ${fmt(sampleDue)} (+${dueDays} ngày)`;
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: SettingsTabKey =
    searchParams.get('tab') === 'pricing' ? 'pricing' : 'facility';

  const [propertySettings, setPropertySettings] =
    React.useState<ApiPropertySettings | null>(null);
  const [floors, setFloors] = React.useState<ApiFloorItem[]>([]);
  const [tariffPlans, setTariffPlans] = React.useState<ApiTariffPlan[]>([]);
  const [services, setServices] = React.useState<ApiServiceItem[]>([]);
  const [canManageSettings, setCanManageSettings] = React.useState(false);
  const [canManagePricing, setCanManagePricing] = React.useState(false);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [name, setName] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [timezone, setTimezone] = React.useState('Asia/Ho_Chi_Minh');
  const [billingCloseDayText, setBillingCloseDayText] = React.useState('25');
  const [dueDaysText, setDueDaysText] = React.useState('5');
  const [propertyFormError, setPropertyFormError] = React.useState<string | null>(null);
  const [isSavingProperty, setIsSavingProperty] = React.useState(false);

  const [floorDialogOpen, setFloorDialogOpen] = React.useState(false);
  const [editingFloorId, setEditingFloorId] = React.useState<string | null>(null);
  const [confirmDeleteFloor, setConfirmDeleteFloor] = React.useState<ApiFloorItem | null>(
    null,
  );
  const [isDeletingFloor, setIsDeletingFloor] = React.useState(false);

  const loadAll = React.useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    setLoadError(null);
    try {
      const [propRes, floorsRes, tariffsRes, servicesRes] = await Promise.all([
        fetchPropertySettingsApi(),
        fetchFloorsApi(),
        fetchTariffPlansApi(),
        fetchServicesApi(),
      ]);
      setPropertySettings(propRes.settings);
      setCanManageSettings(propRes.canManage);
      setFloors(floorsRes.floors);
      setTariffPlans(tariffsRes.plans);
      setCanManagePricing(tariffsRes.canManage);
      setServices(servicesRes.services);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Không tải được cấu hình cơ sở.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  React.useEffect(() => {
    if (!propertySettings) return;
    setName(propertySettings.name);
    setAddress(propertySettings.address);
    setTimezone(propertySettings.timezone);
    setBillingCloseDayText(String(propertySettings.billingCloseDay));
    setDueDaysText(String(propertySettings.dueDays));
  }, [propertySettings]);

  const sortedFloors = React.useMemo(
    () => [...floors].sort((a, b) => a.sortOrder - b.sortOrder),
    [floors],
  );

  const totalRoomsOnFloors = React.useMemo(
    () => sortedFloors.reduce((sum, floor) => sum + floor.roomCount, 0),
    [sortedFloors],
  );

  const editingFloor = React.useMemo(
    () => floors.find((floor) => floor.id === editingFloorId) ?? null,
    [floors, editingFloorId],
  );

  const isPropertyDirty =
    propertySettings !== null &&
    (name !== propertySettings.name ||
      address !== propertySettings.address ||
      timezone !== propertySettings.timezone ||
      billingCloseDayText !== String(propertySettings.billingCloseDay) ||
      dueDaysText !== String(propertySettings.dueDays));

  const schedulePreview = formatSampleSchedulePreview(billingCloseDayText, dueDaysText);

  const handleTabChange = (nextTab: string) => {
    if (nextTab !== 'facility' && nextTab !== 'pricing') return;
    setSearchParams(nextTab === 'pricing' ? { tab: 'pricing' } : {}, {
      replace: true,
    });
  };

  const handleResetPropertyForm = () => {
    if (!propertySettings) return;
    setName(propertySettings.name);
    setAddress(propertySettings.address);
    setTimezone(propertySettings.timezone);
    setBillingCloseDayText(String(propertySettings.billingCloseDay));
    setDueDaysText(String(propertySettings.dueDays));
    setPropertyFormError(null);
  };

  const handleSavePropertySettings = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!canManageSettings || isSavingProperty) return;
    setPropertyFormError(null);

    const parsedCloseDay = Number.parseInt(billingCloseDayText.trim(), 10);
    const parsedDueDays = Number.parseInt(dueDaysText.trim(), 10);

    if (!Number.isSafeInteger(parsedCloseDay) || parsedCloseDay < 1 || parsedCloseDay > 28) {
      setPropertyFormError('Ngày chốt kỳ hàng tháng phải là số nguyên từ 1 đến 28.');
      return;
    }
    if (!Number.isSafeInteger(parsedDueDays) || parsedDueDays < 0 || parsedDueDays > 60) {
      setPropertyFormError('Số ngày hạn thanh toán phải từ 0 đến 60.');
      return;
    }

    setIsSavingProperty(true);
    try {
      const updated = await updatePropertySettingsApi({
        name: name.trim(),
        address: address.trim(),
        timezone,
        billingCloseDay: parsedCloseDay,
        dueDays: parsedDueDays,
      });
      setPropertySettings(updated);
      toast.add({
        type: 'success',
        title: 'Đã lưu cấu hình cơ sở',
        description: updated.name,
      });
    } catch (error) {
      setPropertyFormError(
        error instanceof Error ? error.message : 'Không lưu được cấu hình cơ sở.',
      );
    } finally {
      setIsSavingProperty(false);
    }
  };

  const handleConfirmDeleteFloor = async () => {
    if (!confirmDeleteFloor || isDeletingFloor) return;
    const target = confirmDeleteFloor;
    setIsDeletingFloor(true);
    try {
      await deleteFloorApi(target.id);
      toast.add({
        type: 'info',
        title: 'Đã xóa tầng',
        description: target.name,
      });
      setConfirmDeleteFloor(null);
      await loadAll(false);
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể xóa tầng',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
      setConfirmDeleteFloor(null);
    } finally {
      setIsDeletingFloor(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Cấu hình cơ sở
          </h2>
          {!isLoading && !canManageSettings && (
            <Badge variant="outline">Chỉ xem</Badge>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          isDisabled={isRefreshing}
          onClick={() => void loadAll(true)}
        >
          {isRefreshing ? (
            <Spinner data-icon="inline-start" aria-hidden="true" />
          ) : (
            <RefreshCw data-icon="inline-start" aria-hidden="true" />
          )}
          Làm mới
        </Button>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Không tải được cấu hình cơ sở</AlertTitle>
          <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void loadAll(true)}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 divide-x divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-2 p-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 divide-x divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Cơ sở hiện hành</p>
            <p className="mt-1 truncate text-base font-semibold text-foreground">
              {propertySettings?.name ?? '—'}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {propertySettings?.timezone ?? 'Asia/Ho_Chi_Minh'}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Lịch chốt kỳ</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              Ngày {propertySettings?.billingCloseDay ?? 25}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              Hạn nộp +{propertySettings?.dueDays ?? 5} ngày
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Số tầng / phòng</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {sortedFloors.length} tầng
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {totalRoomsOnFloors} phòng đang hoạt động
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Biểu giá &amp; dịch vụ</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {tariffPlans.length} / {services.length}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Biểu giá điện nước / dịch vụ
            </p>
          </div>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList variant="line">
          <TabsTrigger value="facility">
            <Building2 className="size-4" aria-hidden="true" />
            Thông tin cơ sở &amp; tầng
          </TabsTrigger>
          <TabsTrigger value="pricing">
            <Tags className="size-4" aria-hidden="true" />
            Biểu giá &amp; dịch vụ
          </TabsTrigger>
        </TabsList>

        <TabsContent value="facility" className="mt-4 space-y-5">
          <form onSubmit={handleSavePropertySettings}>
            <Card className="gap-0 py-0">
              <CardHeader className="border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
                <CardTitle className="text-sm font-semibold text-foreground">
                  Thông tin cơ sở &amp; lịch chốt hóa đơn
                </CardTitle>
              </CardHeader>

              <CardContent className="p-5">
                {isLoading ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : (
                  <FieldSet>
                    <FieldGroup>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor="property-name">Tên cơ sở</FieldLabel>
                          <Input
                            id="property-name"
                            value={name}
                            disabled={!canManageSettings}
                            onChange={(event) => setName(event.target.value)}
                            maxLength={160}
                            required
                          />
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="property-timezone">Múi giờ</FieldLabel>
                          <Select
                            value={timezone}
                            disabled={!canManageSettings}
                            onValueChange={setTimezone}
                          >
                            <SelectTrigger id="property-timezone" className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {TIMEZONE_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </Field>
                      </div>

                      <Field>
                        <FieldLabel htmlFor="property-address">Địa chỉ</FieldLabel>
                        <Input
                          id="property-address"
                          value={address}
                          disabled={!canManageSettings}
                          onChange={(event) => setAddress(event.target.value)}
                          maxLength={500}
                          required
                        />
                      </Field>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor="property-close-day">
                            Ngày chốt kỳ hàng tháng (1–28)
                          </FieldLabel>
                          <Input
                            id="property-close-day"
                            type="number"
                            min={1}
                            max={28}
                            value={billingCloseDayText}
                            disabled={!canManageSettings}
                            onChange={(event) =>
                              setBillingCloseDayText(event.target.value)
                            }
                            required
                          />
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="property-due-days">
                            Số ngày hạn thanh toán
                          </FieldLabel>
                          <Input
                            id="property-due-days"
                            type="number"
                            min={0}
                            max={60}
                            value={dueDaysText}
                            disabled={!canManageSettings}
                            onChange={(event) => setDueDaysText(event.target.value)}
                            required
                          />
                          {schedulePreview && (
                            <FieldDescription>{schedulePreview}</FieldDescription>
                          )}
                        </Field>
                      </div>

                      {propertyFormError && <FieldError>{propertyFormError}</FieldError>}
                    </FieldGroup>
                  </FieldSet>
                )}
              </CardContent>

              {canManageSettings && (
                <CardFooter className="flex justify-end gap-2 border-t border-border px-5 py-3.5 [.border-t]:pt-3.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    isDisabled={!isPropertyDirty || isSavingProperty}
                    onClick={handleResetPropertyForm}
                  >
                    <RotateCcw data-icon="inline-start" aria-hidden="true" />
                    Hoàn tác
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    isDisabled={!isPropertyDirty || isSavingProperty}
                  >
                    {isSavingProperty && (
                      <Spinner data-icon="inline-start" aria-hidden="true" />
                    )}
                    Lưu cấu hình
                  </Button>
                </CardFooter>
              )}
            </Card>
          </form>

          <Card className="gap-0 py-0">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-3.5 [.border-b]:pb-3.5">
              <CardTitle className="text-sm font-semibold text-foreground">
                Danh sách tầng
              </CardTitle>
              {canManageSettings && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingFloorId(null);
                    setFloorDialogOpen(true);
                  }}
                >
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Thêm tầng
                </Button>
              )}
            </CardHeader>

            <CardContent className="px-5 py-0">
              {isLoading ? (
                <div className="space-y-3 py-4">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div key={idx} className="grid grid-cols-4 items-center gap-4">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-12" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="ml-auto h-7 w-7" />
                    </div>
                  ))}
                </div>
              ) : sortedFloors.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Chưa có tầng nào được cấu hình
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Thêm tầng để tổ chức sơ đồ ma trận phòng và bộ lọc báo cáo.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-0">Tên tầng</TableHead>
                      <TableHead>Thứ tự</TableHead>
                      <TableHead>Số phòng</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      {canManageSettings && (
                        <TableHead className="w-12 pr-0 text-right">
                          <span className="sr-only">Thao tác</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedFloors.map((floor) => (
                      <TableRow key={floor.id}>
                        <TableCell className="pl-0 font-medium text-foreground">
                          {floor.name}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {floor.sortOrder}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {floor.roomCount} phòng
                        </TableCell>
                        <TableCell>
                          <StatusIndicator
                            label={floor.roomCount > 0 ? 'Đang sử dụng' : 'Chưa có phòng'}
                            tone={floor.roomCount > 0 ? 'occupied' : 'neutral'}
                          />
                        </TableCell>
                        {canManageSettings && (
                          <TableCell className="pr-0 text-right">
                            <DropdownMenuTrigger>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Thao tác ${floor.name}`}
                              >
                                <MoreHorizontal aria-hidden="true" />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuItem
                                  onAction={() => {
                                    setEditingFloorId(floor.id);
                                    setFloorDialogOpen(true);
                                  }}
                                >
                                  <Pencil aria-hidden="true" />
                                  Chỉnh sửa
                                </DropdownMenuItem>
                                {floor.roomCount === 0 && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onAction={() => setConfirmDeleteFloor(floor)}
                                    >
                                      <Trash2 aria-hidden="true" />
                                      Xóa tầng
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenu>
                            </DropdownMenuTrigger>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pricing" className="mt-4">
          <PricingManagementPanel
            tariffPlans={tariffPlans}
            services={services}
            canManage={canManagePricing}
            isLoading={isLoading}
            onReload={() => loadAll(false)}
          />
        </TabsContent>
      </Tabs>

      <FloorDialog
        open={floorDialogOpen}
        onOpenChange={setFloorDialogOpen}
        floors={floors}
        editingFloor={editingFloor}
        onSaved={(_floor, message) => {
          toast.add({ type: 'success', title: message });
          void loadAll(false);
        }}
      />

      <AlertDialog
        open={confirmDeleteFloor !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingFloor) setConfirmDeleteFloor(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa tầng khỏi cơ sở?</AlertDialogTitle>
            <AlertDialogDescription>
              Xóa tầng{' '}
              <span className="font-medium text-foreground">
                {confirmDeleteFloor?.name}
              </span>
              . Thao tác chỉ áp dụng cho tầng chưa có phòng hoạt động.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingFloor}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeletingFloor}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmDeleteFloor();
              }}
            >
              {isDeletingFloor && <Spinner data-icon="inline-start" aria-hidden="true" />}
              Xóa tầng
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
