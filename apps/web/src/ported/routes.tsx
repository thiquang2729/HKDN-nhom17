import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RouteSkeleton } from './components/page-skeleton';
import Link from './compat/link';
import './auth.css';

const Login = lazy(() => import('./web/app/dang-nhap/page'));
const Register = lazy(() => import('./web/app/dang-ky/page'));
const Verify = lazy(() => import('./web/app/xac-thuc/page'));
const Account = lazy(() => import('./web/app/tai-khoan/page'));
const Entry = lazy(() => import('./web/app/truy-cap/page'));
const Logout = lazy(() => import('./web/app/dang-xuat/page'));
const Rooms = lazy(() => import('./admin/app/(admin)/rooms/page'));
const Residents = lazy(() => import('./admin/app/(admin)/residents/page'));
const ResidentHome = lazy(() => import('./resident/app/page'));
const ResidentNotices = lazy(() => import('./resident/app/notices/page'));
const ResidentTickets = lazy(() => import('./resident/app/tickets/page'));
const ResidentAccount = lazy(() => import('./resident/app/account/page'));

const LegacyLayout = lazy(() =>
  import('./legacy-routes').then((m) => ({ default: m.LegacyLayout })),
);
const AdminModulePlaceholderPage = lazy(() =>
  import('@/features/admin/pages/admin-module-placeholder-page').then((m) => ({
    default: m.AdminModulePlaceholderPage,
  })),
);
const MeterReadingsPage = lazy(() =>
  import('@/features/admin/pages/meter-readings-page').then((m) => ({
    default: m.MeterReadingsPage,
  })),
);
const InvoicesPage = lazy(() =>
  import('@/features/admin/pages/invoices-page').then((m) => ({
    default: m.InvoicesPage,
  })),
);
const DebtsPage = lazy(() =>
  import('@/features/admin/pages/debts-page').then((m) => ({
    default: m.DebtsPage,
  })),
);
const CashLedgerPage = lazy(() =>
  import('@/features/admin/pages/cash-ledger-page').then((m) => ({
    default: m.CashLedgerPage,
  })),
);
const ReportsPage = lazy(() =>
  import('@/features/admin/pages/reports-page').then((m) => ({
    default: m.ReportsPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/admin/pages/settings-page').then((m) => ({
    default: m.SettingsPage,
  })),
);
const ContractsPage = lazy(() =>
  import('@/features/admin/pages/contracts-page').then((m) => ({
    default: m.ContractsPage,
  })),
);
const NoticesPage = lazy(() =>
  import('@/features/admin/pages/notices-page').then((m) => ({
    default: m.NoticesPage,
  })),
);
const TicketsPage = lazy(() =>
  import('@/features/admin/pages/tickets-page').then((m) => ({
    default: m.TicketsPage,
  })),
);
const StaffPage = lazy(() =>
  import('@/features/admin/pages/staff-page').then((m) => ({
    default: m.StaffPage,
  })),
);

export function PortalRoutes() {
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <Routes>
        <Route path="/" element={<Navigate to="/dang-nhap" replace />} />
        <Route path="/dang-nhap" element={<Login />} />
        <Route path="/dang-ky" element={<Register />} />
        <Route path="/xac-thuc" element={<Verify />} />
        <Route path="/tai-khoan" element={<Account />} />
        <Route path="/truy-cap" element={<Entry />} />
        <Route path="/dang-xuat" element={<Logout />} />

        <Route
          path="/resident"
          element={
            <div className="ported-portal">
              <ResidentHome />
            </div>
          }
        />
        <Route
          path="/resident/notices"
          element={
            <div className="ported-portal">
              <ResidentNotices />
            </div>
          }
        />
        <Route
          path="/resident/tickets"
          element={
            <div className="ported-portal">
              <ResidentTickets />
            </div>
          }
        />
        <Route
          path="/resident/account"
          element={
            <div className="ported-portal">
              <ResidentAccount />
            </div>
          }
        />

        <Route path="/admin" element={<LegacyLayout />}>
          <Route index element={<Navigate to="/admin/rooms" replace />} />
          <Route path="dashboard" element={<Navigate to="/admin/rooms" replace />} />
          <Route path="room-matrix" element={<Navigate to="/admin/rooms" replace />} />
          <Route
            path="rooms"
            element={
              <div className="ported-portal">
                <Rooms />
              </div>
            }
          />
          <Route
            path="residents"
            element={
              <div className="ported-portal">
                <Residents />
              </div>
            }
          />
          <Route path="members" element={<Navigate to="/admin/residents" replace />} />
          <Route path="reservations" element={<AdminModulePlaceholderPage />} />
          <Route path="contracts" element={<ContractsPage />} />
          <Route path="meter-readings" element={<MeterReadingsPage />} />
          <Route path="energy" element={<Navigate to="/admin/meter-readings" replace />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="debts" element={<DebtsPage />} />
          <Route path="cash-ledger" element={<CashLedgerPage />} />
          <Route path="tickets" element={<TicketsPage />} />
          <Route path="notices" element={<NoticesPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="compliance" element={<AdminModulePlaceholderPage />} />
          <Route path="accounts" element={<StaffPage />} />
          <Route path="staff" element={<Navigate to="/admin/accounts" replace />} />
          <Route path="facilities" element={<Navigate to="/admin/accounts" replace />} />
          <Route path="organizations" element={<Navigate to="/admin/settings" replace />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="pricing" element={<Navigate to="/admin/settings?tab=pricing" replace />} />
          <Route path="account" element={<Navigate to="/tai-khoan?portal=admin" replace />} />
          <Route
            path="*"
            element={
              <section className="max-w-xl rounded-lg border border-border bg-card p-6">
                <h2 className="text-base font-semibold text-foreground">
                  Không tìm thấy màn hình quản trị
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Đường dẫn này chưa thuộc danh sách màn hình hiện hành của Admin Portal.
                </p>
                <Link
                  href="/admin/rooms"
                  className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4"
                >
                  Về Phòng &amp; sơ đồ
                </Link>
              </section>
            }
          />
        </Route>

        <Route
          path="*"
          element={
            <main className="p-8">
              <h1>Không tìm thấy trang</h1>
              <Link href="/dang-nhap">Về đăng nhập</Link>
            </main>
          }
        />
      </Routes>
    </Suspense>
  );
}
