import * as React from 'react';
import { Camera, Lock, MoreHorizontal, Pencil, Plus } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import { InlineActionFeedback } from '@/features/admin/components/inline-action-feedback';
import { ManualReadingDialog } from '@/features/admin/components/manual-reading-dialog';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { UtilityConsumptionChart } from '@/features/admin/components/utility-consumption-chart';
import { useAdminSampleStore } from '@/features/admin/data/admin-sample-store';
import {
  FACILITY_SUMMARY,
  type ManualReadingSampleItem,
} from '@/features/admin/data/sample-portal-data';
import { formatNumber } from '@/features/admin/lib/format';
import { cn } from '@/lib/utils';

type ReadingLockFilter = 'all' | 'unlocked' | 'locked';

const LOCK_FILTERS: readonly { value: ReadingLockFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'unlocked', label: 'Chờ lập hóa đơn' },
  { value: 'locked', label: 'Đã chốt' },
];

export function MeterReadingsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const { readings, utilitySeries } = useAdminSampleStore();

  const [filter, setFilter] = React.useState<ReadingLockFilter>('all');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingReading, setEditingReading] =
    React.useState<ManualReadingSampleItem | null>(null);
  const [previewEvidence, setPreviewEvidence] =
    React.useState<PreviewEvidenceItem | null>(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

  const latestUtility = utilitySeries[utilitySeries.length - 1];

  const filteredReadings = React.useMemo(() => {
    if (filter === 'unlocked') {
      return readings.filter((item) => !item.lockedForBilling);
    }
    if (filter === 'locked') {
      return readings.filter((item) => item.lockedForBilling);
    }
    return readings;
  }, [readings, filter]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedReadings,
    setPage,
  } = usePagination(filteredReadings, 6);

  const handleOpenCreate = () => {
    setEditingReading(null);
    setDialogOpen(true);
  };

  const handleOpenEdit = (item: ManualReadingSampleItem) => {
    setEditingReading(item);
    setDialogOpen(true);
  };

  const handleOpenEvidence = (item: ManualReadingSampleItem) => {
    setPreviewEvidence({
      code: item.evidenceCode,
      title: `Ảnh đồng hồ ${item.utility === 'electricity' ? 'điện' : 'nước'} ${item.roomCode}`,
      subtitle: `${item.periodLabel} · ${item.readAt}`,
      previewUrl: item.evidencePreviewUrl,
    });
  };

  const handleFilterChange = (nextFilter: ReadingLockFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Chỉ số điện nước thủ công · {FACILITY_SUMMARY.periodLabel}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sản lượng tiêu thụ tổng hợp từ chỉ số nhập tay kèm ảnh đồng hồ bắt buộc của cơ sở {FACILITY_SUMMARY.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="flex gap-6 text-left sm:text-right">
            <div>
              <div className="text-xs text-muted-foreground">Điện kỳ T10</div>
              <div className="text-lg font-semibold text-foreground tabular-nums">
                {formatNumber(latestUtility?.electricityKwh ?? 0)} kWh
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Nước kỳ T10</div>
              <div className="text-lg font-semibold text-foreground tabular-nums">
                {formatNumber(latestUtility?.waterCubicMeters ?? 0)} m³
              </div>
            </div>
          </div>

          <Button type="button" size="sm" onClick={handleOpenCreate}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Nhập chỉ số thủ công
          </Button>
        </div>
      </div>

      <SampleDataNotice context="B02 · Chỉ số điện nước" />

      <InlineActionFeedback
        message={feedbackMessage}
        onDismiss={() => setFeedbackMessage(null)}
      />

      <Card className="shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">Sản lượng tiêu thụ toàn tòa theo kỳ</CardTitle>
          <CardDescription>
            Theo dõi biến động điện (kWh) và nước (m³) qua các kỳ chốt thủ công và chuyển xem các tháng trước.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <UtilityConsumptionChart data={utilitySeries} />
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <CardTitle className="text-base">Chỉ số nhập tay gần nhất</CardTitle>
            <CardDescription>
              Chỉ số chưa lên hóa đơn được phép chỉnh sửa kèm ghi chú audit; khi đã phát hành hóa đơn sẽ bất biến.
            </CardDescription>
          </div>

          <div
            role="group"
            aria-label="Lọc trạng thái chốt chỉ số"
            className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
          >
            {LOCK_FILTERS.map((option) => {
              const selected = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleFilterChange(option.value)}
                  className={cn(
                    'rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <Table aria-label="Bảng chỉ số điện nước nhập tay">
            <TableHeader>
              <TableRow>
                <TableHead>Phòng</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Kỳ / mục đích</TableHead>
                <TableHead className="text-right">Chỉ số cũ</TableHead>
                <TableHead className="text-right">Chỉ số mới</TableHead>
                <TableHead className="text-right">Tiêu thụ</TableHead>
                <TableHead>Ảnh đồng hồ</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedReadings.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium text-foreground tabular-nums">
                    {item.roomCode}
                  </TableCell>
                  <TableCell>{item.utility === 'electricity' ? 'Điện' : 'Nước'}</TableCell>
                  <TableCell className="text-muted-foreground">
                    <div>{item.periodLabel}</div>
                    <div className="text-xs text-muted-foreground/80">{item.readAt}</div>
                    {item.auditNote && (
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        Sửa: {item.auditNote}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {formatNumber(item.previousValue)}
                  </TableCell>
                  <TableCell className="text-right font-medium text-foreground tabular-nums">
                    {formatNumber(item.currentValue)}
                  </TableCell>
                  <TableCell className="text-right font-medium text-foreground tabular-nums">
                    {formatNumber(item.consumption)} {item.unit}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => handleOpenEvidence(item)}
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-primary hover:underline"
                    >
                      <Camera aria-hidden="true" className="size-3.5" />
                      {item.evidenceCode}
                    </button>
                  </TableCell>
                  <TableCell>
                    <StatusIndicator
                      label={item.lockedForBilling ? 'Đã chốt hóa đơn' : 'Chờ lập hóa đơn'}
                      tone={item.lockedForBilling ? 'occupied' : 'neutral'}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenuTrigger>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Thao tác chỉ số phòng ${item.roomCode}`}
                      >
                        <MoreHorizontal />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>
                            {item.roomCode} · {item.utility === 'electricity' ? 'Điện' : 'Nước'}
                          </DropdownMenuLabel>
                          <DropdownMenuItem
                            textValue="Xem ảnh đồng hồ"
                            onAction={() => handleOpenEvidence(item)}
                          >
                            <Camera />
                            Xem ảnh đồng hồ
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            textValue="Điều chỉnh chỉ số"
                            isDisabled={item.lockedForBilling}
                            onAction={() => handleOpenEdit(item)}
                          >
                            {item.lockedForBilling ? <Lock /> : <Pencil />}
                            {item.lockedForBilling
                              ? 'Đã chốt hóa đơn (bất biến)'
                              : 'Điều chỉnh chỉ số'}
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenu>
                    </DropdownMenuTrigger>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            startIndex={startIndex}
            endIndex={endIndex}
            itemLabel="chỉ số"
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <ManualReadingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        role={role}
        editingReading={editingReading}
        onSaved={(msg) => setFeedbackMessage(msg)}
      />

      <EvidencePreviewDialog
        item={previewEvidence}
        onOpenChange={(open) => {
          if (!open) setPreviewEvidence(null);
        }}
      />
    </div>
  );
}
