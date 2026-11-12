import * as React from 'react';
import { Building2, Pencil, Plus, RotateCcw, Tags, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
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
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { FloorDialog } from '@/features/admin/components/floor-dialog';
import { InlineActionFeedback } from '@/features/admin/components/inline-action-feedback';
import { PricingManagementPanel } from '@/features/admin/components/pricing-management-panel';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import type { FloorSampleItem } from '@/features/admin/data/sample-portal-data';
import { cn } from '@/lib/utils';

type SettingsTabKey = 'facility' | 'pricing';

const TIMEZONE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'Asia/Ho_Chi_Minh', label: 'Asia/Ho_Chi_Minh (GMT+7 — Việt Nam)' },
  { value: 'Asia/Bangkok', label: 'Asia/Bangkok (GMT+7)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (GMT+8)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
];

function formatSampleSchedulePreview(closeDayText: string, dueDaysText: string): string | null {
  const closeDay = Number.parseInt(closeDayText.trim(), 10);
  const dueDays = Number.parseInt(dueDaysText.trim(), 10);
  if (
    !Number.isSafeInteger(closeDay) ||
    closeDay < 1 ||
    closeDay > 28 ||
    !Number.isSafeInteger(dueDays) ||
    dueDays < 0
  ) {
    return null;
  }
  const previewDate = new Date(Date.UTC(2026, 10, closeDay + dueDays));
  const dueDayStr = String(previewDate.getUTCDate()).padStart(2, '0');
  const dueMonthStr = String(previewDate.getUTCMonth() + 1).padStart(2, '0');
  const closeDayStr = String(closeDay).padStart(2, '0');
  return `Ví dụ kỳ T11: chốt ${closeDayStr}/11 → hạn nộp ${dueDayStr}/${dueMonthStr}`;
}

export function SettingsPage() {
  const {
    propertySettings,
    floors,
    tariffPlans,
    services,
    updatePropertySettings,
    deleteFloor,
  } = useAdminSampleStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: SettingsTabKey =
    searchParams.get('tab') === 'pricing' ? 'pricing' : 'facility';

  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

  // Form state for Singleton property_settings (A01)
  const [name, setName] = React.useState(propertySettings.name);
  const [address, setAddress] = React.useState(propertySettings.address);
  const [timezone, setTimezone] = React.useState(propertySettings.timezone);
  const [billingCloseDayText, setBillingCloseDayText] = React.useState(
    String(propertySettings.billingCloseDay),
  );
  const [dueDaysText, setDueDaysText] = React.useState(
    String(propertySettings.dueDays),
  );
  const [propertyFormError, setPropertyFormError] = React.useState<string | null>(null);

  // Floor dialog & confirm alert state
  const [floorDialogOpen, setFloorDialogOpen] = React.useState(false);
  const [editingFloorId, setEditingFloorId] = React.useState<string | null>(null);
  const [confirmDeleteFloor, setConfirmDeleteFloor] = React.useState<FloorSampleItem | null>(
    null,
  );

  React.useEffect(() => {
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
    name !== propertySettings.name ||
    address !== propertySettings.address ||
    timezone !== propertySettings.timezone ||
    billingCloseDayText !== String(propertySettings.billingCloseDay) ||
    dueDaysText !== String(propertySettings.dueDays);

  const schedulePreview = formatSampleSchedulePreview(billingCloseDayText, dueDaysText);

  const handleTabChange = (nextTab: string) => {
    if (nextTab !== 'facility' && nextTab !== 'pricing') {
      return;
    }
    setSearchParams(nextTab === 'pricing' ? { tab: 'pricing' } : {}, {
      replace: true,
    });
  };

  const handleResetPropertyForm = () => {
    setName(propertySettings.name);
    setAddress(propertySettings.address);
    setTimezone(propertySettings.timezone);
    setBillingCloseDayText(String(propertySettings.billingCloseDay));
    setDueDaysText(String(propertySettings.dueDays));
    setPropertyFormError(null);
  };

  const handleSavePropertySettings = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPropertyFormError(null);

    const parsedCloseDay = Number.parseInt(billingCloseDayText.trim(), 10);
    const parsedDueDays = Number.parseInt(dueDaysText.trim(), 10);

    if (!Number.isSafeInteger(parsedCloseDay)) {
      setPropertyFormError('Ngày chốt kỳ hàng tháng phải là số nguyên từ 1 đến 28.');
      return;
    }
    if (!Number.isSafeInteger(parsedDueDays)) {
      setPropertyFormError('Số ngày hạn thanh toán phải là số nguyên không âm.');
      return;
    }

    const result = updatePropertySettings({
      name,
      address,
      timezone,
      billingCloseDay: parsedCloseDay,
      dueDays: parsedDueDays,
    });

    if (!result.ok) {
      setPropertyFormError(result.error);
      return;
    }

    setFeedbackMessage(
      `Đã lưu cấu hình cơ sở "${result.data.name}" (chốt kỳ ngày ${result.data.billingCloseDay}, hạn thanh toán +${result.data.dueDays} ngày).`,
    );
  };

  const handleConfirmDeleteFloor = () => {
    if (!confirmDeleteFloor) return;
    const result = deleteFloor(confirmDeleteFloor.id);
    setFeedbackMessage(
      result.ok
        ? `Đã xóa tầng "${confirmDeleteFloor.name}" khỏi danh sách tầng.`
        : result.error,
    );
    setConfirmDeleteFloor(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Cấu hình cơ sở · {propertySettings.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản trị tòa nhà duy nhất, danh sách tầng (A01) và biểu giá điện nước, dịch vụ định kỳ (B05).
          </p>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          Cơ sở #1 · {sortedFloors.length} tầng · {totalRoomsOnFloors} phòng
        </p>
      </div>

      <SampleDataNotice context="A01 / B05 · Cấu hình cơ sở & đơn giá dịch vụ" />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList aria-label="Phân mục cấu hình cơ sở">
          <TabsTrigger value="facility">
            <Building2 aria-hidden="true" />
            <span>Thông tin cơ sở & Tầng</span>
          </TabsTrigger>
          <TabsTrigger value="pricing">
            <Tags aria-hidden="true" />
            <span>
              Đơn giá & dịch vụ ({tariffPlans.length} biểu giá · {services.length} dịch vụ)
            </span>
          </TabsTrigger>
        </TabsList>

        <InlineActionFeedback
          message={feedbackMessage}
          onDismiss={() => setFeedbackMessage(null)}
        />

        <TabsContent value="facility">
          <div className="grid items-start gap-6 xl:grid-cols-12">
            <Card className="gap-0 py-0 shadow-none xl:col-span-7">
              <CardHeader className="border-b border-border py-4">
                <CardTitle className="text-base">
                  Thông tin tòa nhà & chu kỳ thu phí
                </CardTitle>
                <CardDescription>
                  Thiết lập duy nhất (Singleton id = 1) dùng chung cho hợp đồng và hóa đơn.
                </CardDescription>
                <CardAction className="text-xs text-muted-foreground tabular-nums">
                  Cập nhật: {propertySettings.updatedAt}
                </CardAction>
              </CardHeader>

              <form onSubmit={handleSavePropertySettings}>
                <CardContent className="space-y-5 py-5">
                  <FieldSet>
                    <FieldGroup>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor="property-name">
                            Tên cơ sở / tòa nhà *
                          </FieldLabel>
                          <Input
                            id="property-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Ví dụ: HKDN Central"
                            maxLength={120}
                            required
                          />
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="property-timezone">
                            Múi giờ hệ thống *
                          </FieldLabel>
                          <Select value={timezone} onValueChange={setTimezone}>
                            <SelectTrigger id="property-timezone">
                              <SelectValue placeholder="Chọn múi giờ" />
                            </SelectTrigger>
                            <SelectContent>
                              {TIMEZONE_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </Field>
                      </div>

                      <Field>
                        <FieldLabel htmlFor="property-address">
                          Địa chỉ cơ sở *
                        </FieldLabel>
                        <Input
                          id="property-address"
                          value={address}
                          onChange={(event) => setAddress(event.target.value)}
                          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                          maxLength={250}
                          required
                        />
                        <FieldDescription>
                          Dùng cho tiêu đề hóa đơn PDF, hợp đồng thuê và xuất khai báo tạm trú.
                        </FieldDescription>
                      </Field>
                    </FieldGroup>
                  </FieldSet>

                  <Separator />

                  <FieldSet>
                    <FieldGroup>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor="property-close-day">
                            Ngày chốt kỳ hàng tháng (1–28) *
                          </FieldLabel>
                          <Input
                            id="property-close-day"
                            type="number"
                            min={1}
                            max={28}
                            step={1}
                            value={billingCloseDayText}
                            onChange={(event) => setBillingCloseDayText(event.target.value)}
                            className="tabular-nums"
                            required
                          />
                          <FieldDescription>
                            Giới hạn 1–28 để áp dụng đồng nhất cả tháng 2.
                          </FieldDescription>
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="property-due-days">
                            Số ngày hạn thanh toán (due_days) *
                          </FieldLabel>
                          <Input
                            id="property-due-days"
                            type="number"
                            min={0}
                            max={90}
                            step={1}
                            value={dueDaysText}
                            onChange={(event) => setDueDaysText(event.target.value)}
                            className="tabular-nums"
                            required
                          />
                          <FieldDescription className="tabular-nums">
                            {schedulePreview ?? 'Số ngày cộng thêm sau ngày phát hành.'}
                          </FieldDescription>
                        </Field>
                      </div>
                    </FieldGroup>
                  </FieldSet>

                  {propertyFormError && <FieldError>{propertyFormError}</FieldError>}
                </CardContent>

                <CardFooter className="justify-between gap-3 border-t border-border py-4">
                  <StatusIndicator
                    label={isPropertyDirty ? 'Có thay đổi chưa lưu' : 'Đã đồng bộ cấu hình'}
                    tone={isPropertyDirty ? 'expiring' : 'occupied'}
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      isDisabled={!isPropertyDirty}
                      onClick={handleResetPropertyForm}
                    >
                      <RotateCcw data-icon="inline-start" aria-hidden="true" />
                      Khôi phục
                    </Button>
                    <Button type="submit" size="sm">
                      Lưu cấu hình cơ sở
                    </Button>
                  </div>
                </CardFooter>
              </form>
            </Card>

            <Card className="gap-0 py-0 shadow-none xl:col-span-5">
              <CardHeader className="border-b border-border py-4">
                <CardTitle className="text-base">Danh sách tầng</CardTitle>
                <CardDescription className="tabular-nums">
                  {sortedFloors.length} tầng · {totalRoomsOnFloors} phòng đang quản lý
                </CardDescription>
                <CardAction>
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
                </CardAction>
              </CardHeader>

              <CardContent className="px-0 pt-0">
                <TooltipProvider>
                  <Table aria-label="Bảng danh sách tầng của cơ sở">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-5">Thứ tự</TableHead>
                        <TableHead>Tên tầng</TableHead>
                        <TableHead className="text-right">Phòng</TableHead>
                        <TableHead className="px-5 text-right">Thao tác</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedFloors.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="px-5 py-8 text-center text-sm text-muted-foreground"
                          >
                            Chưa có tầng nào được cấu hình.
                          </TableCell>
                        </TableRow>
                      ) : (
                        sortedFloors.map((floor) => {
                          const hasRooms = floor.roomCount > 0;
                          return (
                            <TableRow key={floor.id}>
                              <TableCell className="px-5 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                                #{floor.sortOrder}
                              </TableCell>
                              <TableCell className="py-3">
                                <div className="font-medium text-foreground">{floor.name}</div>
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                  {hasRooms ? 'Đang có phòng sử dụng' : 'Tầng trống · Có thể xóa'}
                                </div>
                              </TableCell>
                              <TableCell className="py-3 text-right font-medium text-foreground tabular-nums">
                                {floor.roomCount}
                              </TableCell>
                              <TableCell className="px-5 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-xs"
                                          aria-label={`Sửa ${floor.name}`}
                                          onClick={() => {
                                            setEditingFloorId(floor.id);
                                            setFloorDialogOpen(true);
                                          }}
                                        >
                                          <Pencil aria-hidden="true" />
                                        </Button>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>Sửa tên & thứ tự tầng</TooltipContent>
                                  </Tooltip>

                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-xs"
                                          isDisabled={hasRooms}
                                          aria-label={`Xóa ${floor.name}`}
                                          className={cn(
                                            !hasRooms &&
                                              'text-[var(--status-overdue)] hover:bg-destructive/10 hover:text-[var(--status-overdue)]',
                                          )}
                                          onClick={() => setConfirmDeleteFloor(floor)}
                                        >
                                          <Trash2 aria-hidden="true" />
                                        </Button>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {hasRooms
                                        ? `Khóa xóa vì đang có ${floor.roomCount} phòng tham chiếu`
                                        : 'Xóa tầng trống'}
                                    </TooltipContent>
                                  </Tooltip>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TooltipProvider>
              </CardContent>

              <CardFooter className="border-t border-border py-3 text-xs text-muted-foreground">
                Thứ tự tầng phải duy nhất; tầng đã có phòng bị khóa xóa (ON DELETE RESTRICT).
              </CardFooter>
            </Card>
          </div>

          <FloorDialog
            open={floorDialogOpen}
            onOpenChange={(open) => {
              setFloorDialogOpen(open);
              if (!open) setEditingFloorId(null);
            }}
            editingFloor={editingFloor}
            onSaved={(_floor, message) => {
              setFeedbackMessage(message);
            }}
          />

          <AlertDialog
            open={confirmDeleteFloor !== null}
            onOpenChange={(open) => {
              if (!open) setConfirmDeleteFloor(null);
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Xóa tầng trống?</AlertDialogTitle>
                <AlertDialogDescription>
                  Tầng <strong>{confirmDeleteFloor?.name}</strong> (#{confirmDeleteFloor?.sortOrder}) hiện chưa có phòng tham chiếu và sẽ bị xóa khỏi danh sách.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Hủy</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDeleteFloor}>
                  Xóa tầng
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </TabsContent>

        <TabsContent value="pricing">
          <PricingManagementPanel onFeedback={(message) => setFeedbackMessage(message)} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
