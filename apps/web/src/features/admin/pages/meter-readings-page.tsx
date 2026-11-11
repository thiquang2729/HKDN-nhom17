import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SampleDataNotice } from '@/features/admin/components/sample-data-notice';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { UtilityConsumptionChart } from '@/features/admin/components/utility-consumption-chart';
import {
  FACILITY_SUMMARY,
  MANUAL_READING_SAMPLE_ITEMS,
  UTILITY_SERIES_DATA,
} from '@/features/admin/data/sample-portal-data';
import { formatNumber } from '@/features/admin/lib/format';

export function MeterReadingsPage() {
  const latestUtility = UTILITY_SERIES_DATA[UTILITY_SERIES_DATA.length - 1];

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
      </div>

      <SampleDataNotice context="B02 · Chỉ số điện nước" />

      <Card className="shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">Sản lượng tiêu thụ toàn tòa theo kỳ</CardTitle>
          <CardDescription>
            Theo dõi biến động điện (kWh) và nước (m³) qua các kỳ chốt thủ công và chuyển xem các tháng trước.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <UtilityConsumptionChart data={UTILITY_SERIES_DATA} />
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">Chỉ số nhập tay gần nhất</CardTitle>
          <CardDescription>
            Chỉ số đã dùng để phát hành hóa đơn kỳ hoặc quyết toán ở trạng thái bất biến.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <Table aria-label="Bảng chỉ số điện nước nhập tay">
            <TableHeader>
              <TableRow>
                <TableHead>Phòng</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Kỳ</TableHead>
                <TableHead className="text-right">Chỉ số cũ</TableHead>
                <TableHead className="text-right">Chỉ số mới</TableHead>
                <TableHead className="text-right">Tiêu thụ</TableHead>
                <TableHead>Ảnh đồng hồ</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MANUAL_READING_SAMPLE_ITEMS.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium text-foreground tabular-nums">
                    {item.roomCode}
                  </TableCell>
                  <TableCell>{item.utility === 'electricity' ? 'Điện' : 'Nước'}</TableCell>
                  <TableCell className="text-muted-foreground">{item.periodLabel}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {formatNumber(item.previousValue)}
                  </TableCell>
                  <TableCell className="text-right font-medium text-foreground tabular-nums">
                    {formatNumber(item.currentValue)}
                  </TableCell>
                  <TableCell className="text-right font-medium text-foreground tabular-nums">
                    {formatNumber(item.consumption)} {item.unit}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {item.evidenceCode}
                  </TableCell>
                  <TableCell>
                    <StatusIndicator
                      label={item.lockedForBilling ? 'Đã chốt hóa đơn' : 'Chờ lập hóa đơn'}
                      tone={item.lockedForBilling ? 'occupied' : 'neutral'}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
