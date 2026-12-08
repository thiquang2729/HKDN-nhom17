import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ReservationsManager } from './reservations-manager';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';

export function AdminModulePlaceholderPage() {
  const [isReservations, setIsReservations] = useState(false);
  useEffect(() => { setIsReservations(window.location.pathname.endsWith('/admin/reservations')); }, []);
  if (isReservations) return <ReservationsManager />;
  const { role, activeItem } = useOutletContext<AdminOutletContext>();

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-2 border-b border-border pb-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-block size-2 rounded-full bg-primary" aria-hidden="true" />
          <span>Mã màn hình {activeItem.screenCode}</span>
          <span aria-hidden="true">·</span>
          <span>Vai trò xem trước: {role}</span>
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          {activeItem.label}
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          {activeItem.summary}
        </p>
      </div>

      {role === 'manager' && activeItem.managerConstraint && (
        <section
          aria-label="Giới hạn phân quyền"
          className="rounded-lg border border-border bg-card p-4"
        >
          <p className="text-sm font-medium text-foreground">
            Giới hạn quyền đối với vai trò manager
          </p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {activeItem.managerConstraint}
          </p>
        </section>
      )}

      <section
        aria-labelledby="module-status-heading"
        className="rounded-lg border border-border bg-card p-5"
      >
        <h3 id="module-status-heading" className="text-sm font-semibold text-foreground">
          Trạng thái triển khai
        </h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Khung điều hướng và định tuyến đã sẵn sàng theo <code>docs/DESIGN.md</code> và{' '}
          <code>docs/ROLES.md</code>. Các endpoint nghiệp vụ <code>/api/v1</code> và giao diện chi tiết của module này chưa được kích hoạt ở giai đoạn khung nền tảng.
        </p>
      </section>
    </div>
  );
}

