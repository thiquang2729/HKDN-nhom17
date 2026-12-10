import { formatVnd } from '@/features/admin/lib/format';

export function MonthlyServiceFees({ services }: {
  services: readonly { serviceId: string; name: string; monthlyVnd: number | null }[];
}) {
  const total = services.reduce((sum, service) => sum + (service.monthlyVnd ?? 0), 0);

  return (
    <section aria-label="Dịch vụ hàng tháng" className="space-y-2 text-sm">
      <h3 className="font-semibold">Dịch vụ hàng tháng</h3>
      <dl className="space-y-2">
        {services.map(service => (
          <div key={service.serviceId} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{service.name}</dt>
            <dd className="shrink-0 tabular-nums">
              {service.monthlyVnd == null ? 'Chưa có giá' : formatVnd(service.monthlyVnd)}
            </dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 border-t border-border pt-2 font-medium">
          <dt>Tổng dự kiến/tháng</dt>
          <dd className="shrink-0 tabular-nums">
            {services.some(service => service.monthlyVnd == null) ? 'Chưa đủ đơn giá' : formatVnd(total)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
