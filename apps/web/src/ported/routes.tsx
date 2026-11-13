import {lazy,Suspense} from 'react';
import {Navigate,Outlet,Route,Routes} from 'react-router-dom';
import {RouteSkeleton} from './components/page-skeleton';
import Link from './compat/link';
const Login=lazy(()=>import('./web/app/dang-nhap/page'));
const Register=lazy(()=>import('./web/app/dang-ky/page'));
const Verify=lazy(()=>import('./web/app/xac-thuc/page'));
const Account=lazy(()=>import('./web/app/tai-khoan/page'));
const Entry=lazy(()=>import('./web/app/truy-cap/page'));
const Logout=lazy(()=>import('./web/app/dang-xuat/page'));
const AdminShell=lazy(()=>import('./admin/app/(admin)/layout'));
const Dashboard=lazy(()=>import('./admin/app/(admin)/dashboard/page'));
const Rooms=lazy(()=>import('./admin/app/(admin)/rooms/page'));
const Residents=lazy(()=>import('./admin/app/(admin)/residents/page'));
const Staff=lazy(()=>import('./admin/app/(admin)/staff/page'));
const Organizations=lazy(()=>import('./admin/app/(admin)/organizations/page'));
const ResidentHome=lazy(()=>import('./resident/app/page'));
import './auth.css';
const LegacyLayout=lazy(()=>import('./legacy-routes').then(m=>({default:m.LegacyLayout})));
const MeterReadingsPage=lazy(()=>import('@/features/admin/pages/meter-readings-page').then(m=>({default:m.MeterReadingsPage})));
const InvoicesPage=lazy(()=>import('@/features/admin/pages/invoices-page').then(m=>({default:m.InvoicesPage})));
const DebtsPage=lazy(()=>import('@/features/admin/pages/debts-page').then(m=>({default:m.DebtsPage})));
const CashLedgerPage=lazy(()=>import('@/features/admin/pages/cash-ledger-page').then(m=>({default:m.CashLedgerPage})));
const ReportsPage=lazy(()=>import('@/features/admin/pages/reports-page').then(m=>({default:m.ReportsPage})));
const SettingsPage=lazy(()=>import('@/features/admin/pages/settings-page').then(m=>({default:m.SettingsPage})));
const ContractsPage=lazy(()=>import('@/features/admin/pages/contracts-page').then(m=>({default:m.ContractsPage})));
export function PortalRoutes(){return <Suspense fallback={<RouteSkeleton/>}><Routes>
<Route element={<LegacyLayout/>}><Route path="/admin/contracts" element={<ContractsPage/>}/><Route path="/admin/meter-readings" element={<MeterReadingsPage/>}/><Route path="/admin/invoices" element={<InvoicesPage/>}/><Route path="/admin/debts" element={<DebtsPage/>}/><Route path="/admin/cash-ledger" element={<CashLedgerPage/>}/><Route path="/admin/reports" element={<ReportsPage/>}/><Route path="/admin/settings" element={<SettingsPage/>}/></Route>
<Route path="/admin/room-matrix" element={<Navigate to="/admin/rooms" replace/>}/><Route path="/admin/pricing" element={<Navigate to="/admin/settings?tab=pricing" replace/>}/>
<Route path="/" element={<Navigate to="/dang-nhap" replace/>}/>
<Route path="/dang-nhap" element={<Login/>}/><Route path="/dang-ky" element={<Register/>}/><Route path="/xac-thuc" element={<Verify/>}/><Route path="/tai-khoan" element={<Account/>}/><Route path="/truy-cap" element={<Entry/>}/><Route path="/dang-xuat" element={<Logout/>}/>
<Route path="/resident" element={<div className="ported-portal"><ResidentHome/></div>}/>
<Route path="/admin" element={<div className="ported-portal"><AdminShell><Outlet/></AdminShell></div>}>
<Route index element={<Navigate to="dashboard" replace/>}/><Route path="dashboard" element={<Dashboard/>}/><Route path="rooms" element={<Rooms/>}/><Route path="residents" element={<Residents/>}/><Route path="staff" element={<Staff/>}/><Route path="organizations" element={<Organizations/>}/><Route path="members" element={<Navigate to="/admin/residents" replace/>}/><Route path="facilities" element={<Navigate to="/admin/staff" replace/>}/>
<Route path="energy" element={<section className="border border-border bg-white p-6"><h1 className="text-2xl font-semibold">Năng lượng</h1><p className="mt-3 text-muted">Chưa có dữ liệu điện/nước được ghi nhận cho tòa nhà.</p><Link className="mt-4 inline-block underline" href="/admin/meter-readings">Mở giao diện nhập chỉ số hiện có</Link></section>}/>
</Route><Route path="*" element={<main className="p-8"><h1>Không tìm thấy trang</h1><Link href="/dang-nhap">Về đăng nhập</Link></main>}/></Routes></Suspense>;}
