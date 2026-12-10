'use client';

import { useEffect, useState } from 'react';
import {
  FileText,
  Home,
  MapPin,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ResidentCardSkeleton } from '@/ported/components/page-skeleton';
import { MonthlyServiceFees } from '@/components/monthly-service-fees';
import { StatusIndicator } from '@/features/admin/components/status-indicator';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { ResidentUsageCard } from '@/ported/resident/components/portal/resident-live-data';
import { ResidentInvoiceCard } from '@/ported/resident/components/portal/resident-invoice-card';
import { RoomRentalContractPreview } from '@/ported/admin/components/room-rental-contract';
import {
  fetchResidentDashboard,
  money as formatMoney,
  dateLabel as formatDate,
  type ResidentDashboard as ResidentDashboardData,
} from '@/ported/resident/lib/resident-dashboard';
function ResidentDashboard() {
  const user = usePortalSession();
  const [residentData, setResidentData] = useState<ResidentDashboardData | null>(
    null,
  );
  const [residentLoading, setResidentLoading] = useState(true);
  const [residentError, setResidentError] = useState('');
  const [contractPreviewOpen, setContractPreviewOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    let controller: AbortController | null = null;
    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      setResidentError('');
      try {
        const data = await fetchResidentDashboard(user, controller.signal);
        if (mounted && !controller.signal.aborted) setResidentData(data);
      } catch (cause) {
        if (mounted && !controller.signal.aborted) {
          setResidentError(
            cause instanceof Error
              ? cause.message
              : 'Không tải được thông tin phòng.',
          );
        }
      } finally {
        if (mounted && !controller.signal.aborted) setResidentLoading(false);
      }
    };
    const refreshOnFocus = () => {
      void load();
    };
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 30_000);
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      mounted = false;
      controller?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [user]);

  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  const todayValue = today.toISOString().slice(0, 10);
  const roomStatus = !residentData?.hasCurrentContract
    ? 'Chưa có phòng'
    : residentData.startsOn && residentData.startsOn > todayValue
      ? 'Sắp thuê'
      : 'Đang thuê';

  return (
    <div className="mx-auto max-w-lg space-y-4 pb-3 lg:grid lg:max-w-none lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-4 lg:col-span-5">
      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-xs">
        {residentLoading ? (
          <ResidentCardSkeleton rows={3} large className="border-0 shadow-none" />
        ) : (
          <>
            <div className="bg-gradient-to-br from-primary to-[#244f6e] p-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25">
                    <Home className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-sky-200">
                      Căn hộ của bạn
                    </p>
                    <h3 className="mt-0.5 text-2xl font-semibold text-white">
                      {residentData?.roomCode ?? 'Chưa được xếp phòng'}
                    </h3>
                  </div>
                </div>
                <span className="rounded-full bg-white/95 px-2.5 py-1 shadow-2xs">
                  <StatusIndicator
                    label={roomStatus}
                    tone={
                      roomStatus === 'Đang thuê'
                        ? 'occupied'
                        : roomStatus === 'Sắp thuê'
                          ? 'reserved'
                          : 'neutral'
                    }
                  />
                </span>
              </div>
              {residentData?.hasCurrentContract && (
                <div className="mt-3 flex items-center gap-1.5 border-t border-white/15 pt-2.5 text-xs text-sky-100">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {residentData.facilityName} · {residentData.floorName}
                </div>
              )}
            </div>
            <div className="p-4">
              {residentData?.hasCurrentContract ? (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-muted-foreground">Sức chứa</span>
                      <p className="mt-0.5 font-semibold tabular-nums text-charcoal">
                        {residentData.occupantCount ?? 1}/
                        {residentData.capacity ?? 1} người
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-muted-foreground">Loại phòng</span>
                      <p className="mt-0.5 font-semibold text-charcoal">
                        {residentData.roomType ?? 'Phòng thuê'}
                      </p>
                    </div>
                    {residentData.areaSqm && (
                      <div className="rounded-lg bg-slate-50 px-3 py-2">
                        <span className="text-muted-foreground">Diện tích</span>
                        <p className="mt-0.5 font-semibold tabular-nums text-charcoal">
                          {residentData.areaSqm} m²
                        </p>
                      </div>
                    )}
                  </div>
                  {!!residentData.tenantNames?.length && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Cư dân trong phòng:{' '}
                      <strong className="font-medium text-charcoal">
                        {residentData.tenantNames.join(', ')}
                      </strong>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs leading-5 text-muted-foreground">
                  {residentError ||
                    'Thông tin phòng sẽ hiển thị sau khi Admin tạo hợp đồng cho bạn.'}
                </p>
              )}
            </div>
          </>
        )}
      </section>

      <section className="rounded-xl border border-border bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <FileText className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-semibold text-charcoal">
              Thông tin hợp đồng thuê
            </h3>
          </div>
          {residentData?.hasCurrentContract && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setContractPreviewOpen(true)}
            >
              <Printer className="h-3.5 w-3.5" data-icon="inline-start" />
              In / Lưu PDF
            </Button>
          )}
        </div>
        {residentLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex justify-between gap-4 border-b border-border pb-3"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-4 w-1/4" /></div>)}
          </div>
        ) : residentData?.hasCurrentContract ? (
          <>
            <p className="mb-3 border-b border-border pb-3 text-xs text-muted-foreground">
              Mã hợp đồng
              <strong className="ml-1 font-semibold text-charcoal">
                {residentData.contractNumber}
              </strong>
            </p>
            <dl className="divide-y divide-border">
              {[
                ['Ngày bắt đầu', formatDate(residentData.startsOn)],
                ['Ngày hết hạn', formatDate(residentData.endsOn)],
                [
                  'Giá thuê đủ tháng theo hợp đồng',
                  formatMoney(residentData.rentAmountVnd),
                ],
                ['Tiền cọc quy định', formatMoney(residentData.requiredDepositVnd)],
                ...(residentData.depositPaidVnd
                  ? [
                      [
                        'Tiền cọc đã đóng',
                        formatMoney(residentData.depositPaidVnd),
                      ] as [string, string],
                    ]
                  : []),
                ...(residentData.billingCloseDay
                  ? [
                      [
                        'Chu kỳ chốt & hạn đóng',
                        `Chốt ngày ${residentData.billingCloseDay} · Hạn ${residentData.dueDays ?? 5} ngày`,
                      ] as [string, string],
                    ]
                  : []),
                ...(residentData.facilityAddress
                  ? [
                      ['Địa chỉ cơ sở', residentData.facilityAddress] as [
                        string,
                        string,
                      ],
                    ]
                  : []),
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium tabular-nums text-charcoal">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            {!!residentData.services?.length && <MonthlyServiceFees services={residentData.services} />}
          </>
        ) : (
          <p className="text-xs leading-5 text-muted-foreground">
            {residentError || 'Chưa có hợp đồng đang thuê hoặc sắp bắt đầu.'}
          </p>
        )}
      </section>

      {contractPreviewOpen && residentData?.hasCurrentContract && (
        <RoomRentalContractPreview
          readOnly
          onClose={() => setContractPreviewOpen(false)}
          room={{
            code: residentData.roomCode ?? '',
            floor: residentData.floorName ?? '',
            roomType: residentData.roomType ?? '',
            areaSqm: residentData.areaSqm ?? '',
            capacity: String(residentData.capacity ?? ''),
            rentAmountVnd: residentData.rentAmountVnd ?? '',
            requiredDepositVnd: residentData.requiredDepositVnd ?? '',
            occupants: residentData.occupantCount ?? 1,
            contractNumber: residentData.contractNumber ?? '',
            propertyAddress: residentData.facilityAddress ?? '',
            tenants: residentData.startsOn && residentData.endsOn
              ? [{
                  name: residentData.residentName || user.displayName,
                  startsOn: residentData.startsOn,
                  endsOn: residentData.endsOn,
                }]
              : [],
          }}
        />
      )}
      </div>

      <div className="space-y-4 lg:col-span-7">
        <ResidentInvoiceCard user={user} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ResidentUsageCard kind="electricity" />
          <ResidentUsageCard kind="water" />
        </div>
      </div>
    </div>
  );
}

export default function ResidentHomePage() {
  return <ResidentDashboard />;
}
