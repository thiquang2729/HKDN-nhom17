'use client';

import { useEffect, useState } from 'react';
import { Bell, CalendarDays, ChevronRight, Clock3, Droplet, FileText, Home, MapPin, Receipt, TrendingDown, TrendingUp, X, Zap } from 'lucide-react';
import { PortalSessionGate, usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { ResidentPortalShell } from '@/ported/resident/components/portal/ResidentPortalShell';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchResidentDashboard, money as formatMoney, dateLabel as formatDate, type ResidentDashboard as ResidentDashboardData } from '@/ported/resident/lib/resident-dashboard';

const electricityByMonth = [
  { label: 'T6', name: 'Tháng 6/2026', value: 160 }, { label: 'T7', name: 'Tháng 7/2026', value: 174 },
  { label: 'T8', name: 'Tháng 8/2026', value: 196 }, { label: 'T9', name: 'Tháng 9/2026', value: 188 },
  { label: 'T10', name: 'Tháng 10/2026', value: 205 }, { label: 'T11', name: 'Tháng 11/2026', value: 182 },
];
const waterByMonth = [
  { label: 'T6', name: 'Tháng 6/2026', value: 11.8 }, { label: 'T7', name: 'Tháng 7/2026', value: 12.2 },
  { label: 'T8', name: 'Tháng 8/2026', value: 13.8 }, { label: 'T9', name: 'Tháng 9/2026', value: 13.2 },
  { label: 'T10', name: 'Tháng 10/2026', value: 13.1 }, { label: 'T11', name: 'Tháng 11/2026', value: 12.4 },
];
type UsageKind = 'electricity' | 'water';
type DetailKind = 'invoice' | UsageKind | 'contract' | 'maintenance' | 'payment-reminder' | 'elevator' | 'garbage' | 'building-rules';
type UsageReading = { label: string; name: string; value: number };
type InvoiceRecord = { month: string; amount: number; due: string; paid: boolean; electricity: number; water: number; service: number };
type ContractRecord = { title: string; status: string; period: string; rent: string; location: string; deposit: string };
type DetailRequest = { kind: DetailKind; monthIndex?: number; invoice?: InvoiceRecord; contract?: ContractRecord };
type DetailContent = { title: string; subtitle: string; rows: { label: string; value: string }[]; note?: string };

const invoices: InvoiceRecord[] = [
  { month: 'T6-2026', amount: 1180000, due: '20/06/2026', paid: true, electricity: 510000, water: 220000, service: 450000 },
  { month: 'T7-2026', amount: 1205000, due: '20/07/2026', paid: true, electricity: 535000, water: 220000, service: 450000 },
  { month: 'T8-2026', amount: 1260000, due: '20/08/2026', paid: true, electricity: 588000, water: 222000, service: 450000 },
  { month: 'T9-2026', amount: 1230000, due: '20/09/2026', paid: true, electricity: 564000, water: 216000, service: 450000 },
  { month: 'T10-2026', amount: 1310000, due: '20/10/2026', paid: true, electricity: 615000, water: 245000, service: 450000 },
  { month: 'T11-2026', amount: 1245000, due: '20/11/2026', paid: false, electricity: 546000, water: 248000, service: 451000 },
];
const contracts: ContractRecord[] = [
  { title: 'Hợp đồng thuê · A-205', status: 'Còn hiệu lực', period: '01/02/2026 – 31/01/2027', rent: '6.500.000 ₫/tháng', location: 'HKDN Residence · Tầng 2', deposit: '13.000.000 ₫' },
  { title: 'Phụ lục hợp đồng · A-205', status: 'Đã ký', period: 'Áp dụng từ 15/09/2026', rent: '6.500.000 ₫/tháng', location: 'HKDN Residence · Tầng 2', deposit: 'Theo hợp đồng chính' },
  { title: 'Hợp đồng thuê · A-205', status: 'Đã kết thúc', period: '01/02/2025 – 31/01/2026', rent: '6.000.000 ₫/tháng', location: 'HKDN Residence · Tầng 2', deposit: 'Đã hoàn tất' },
  { title: 'Hợp đồng gửi xe · B1-035', status: 'Còn hiệu lực', period: '01/01/2026 – 31/12/2026', rent: '150.000 ₫/tháng', location: 'Tầng hầm B1', deposit: '150.000 ₫' },
  { title: 'Biên bản bàn giao · A-205', status: 'Đã ký', period: '01/02/2026', rent: 'Không áp dụng', location: 'HKDN Residence · Tầng 2', deposit: 'Không áp dụng' },
];
const notifications = [
  { kind: 'maintenance' as const, title: 'Bảo trì hệ thống nước', preview: 'Ngày 22/11, từ 08:00 đến 10:00 tại tòa nhà.', date: 'Hôm nay · 09:30', icon: CalendarDays, color: 'bg-blue-50 text-navy' },
  { kind: 'payment-reminder' as const, title: 'Nhắc lịch thanh toán', preview: 'Hóa đơn tháng 11 đến hạn vào ngày 20/11.', date: 'Hôm qua', icon: Clock3, color: 'bg-amber-50 text-amber-700' },
  { kind: 'elevator' as const, title: 'Kiểm tra thang máy', preview: 'Thang máy số 2 được kiểm tra định kỳ vào ngày 25/11.', date: '10/11 · 15:20', icon: Bell, color: 'bg-violet-50 text-violet-700' },
  { kind: 'garbage' as const, title: 'Lịch thu gom rác', preview: 'Rác sinh hoạt được thu gom lúc 18:00 mỗi ngày.', date: '09/11 · 08:00', icon: CalendarDays, color: 'bg-emerald-50 text-emerald-700' },
  { kind: 'building-rules' as const, title: 'Cập nhật nội quy tòa nhà', preview: 'Ban quản lý đã cập nhật hướng dẫn sử dụng khu sinh hoạt chung.', date: '08/11 · 11:45', icon: Bell, color: 'bg-slate-100 text-slate-700' },
];

function pick<T>(items:T[],index:number):T { const item=items[index]??items[0]; if(!item)throw new Error('Chưa có dữ liệu minh họa.'); return item; }
function money(value: number) { return `${value.toLocaleString('vi-VN')} ₫`; }

function UsageCard({ kind, readings, onDetails }: { kind: UsageKind; readings: UsageReading[]; onDetails: (kind: UsageKind, monthIndex: number) => void }) {
  const isElectricity = kind === 'electricity';
  const Icon = isElectricity ? Zap : Droplet;
  const unit = isElectricity ? 'kWh' : 'm³';
  const [selectedIndex, setSelectedIndex] = useState(readings.length - 1);
  const selected = pick(readings,selectedIndex);
  const previous = readings[selectedIndex - 1];
  const change = previous ? Math.round(Math.abs((selected.value - previous.value) / previous.value) * 100) : null;
  const decreased = previous ? selected.value <= previous.value : true;
  const maxValue = Math.max(...readings.map(reading => reading.value));
  const TrendIcon = decreased ? TrendingDown : TrendingUp;

  return <section className="rounded-sm border border-border bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-3">
      <div><div className="flex items-center gap-1.5 text-xs text-muted"><Icon className={`h-4 w-4 ${isElectricity ? 'text-amber-600' : 'text-sky-600'}`}/>{isElectricity ? 'Điện' : 'Nước'} · {selected.name}</div><p className="mt-1 text-2xl font-semibold text-charcoal">{selected.value.toLocaleString('vi-VN')} <span className="text-sm font-medium">{unit}</span></p><p className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${decreased ? 'text-emerald-700' : 'text-amber-700'}`}>{change === null ? null : <TrendIcon className="h-3 w-3"/>}{change === null ? 'Chưa có kỳ trước để so sánh' : `${change}% ${decreased ? 'giảm' : 'tăng'} so với tháng trước`}</p></div>
      <label className="sr-only" htmlFor={`${kind}-month`}>Chọn tháng {isElectricity ? 'điện' : 'nước'}</label><select id={`${kind}-month`} value={selectedIndex} onChange={event => setSelectedIndex(Number(event.target.value))} className="max-w-28 rounded-sm border border-border bg-white px-2 py-1.5 text-xs text-charcoal"><option value="0">Tháng 6</option><option value="1">Tháng 7</option><option value="2">Tháng 8</option><option value="3">Tháng 9</option><option value="4">Tháng 10</option><option value="5">Tháng 11</option></select>
    </div>
    <div className="mt-3 border-t border-border pt-3"><div className="mb-2 flex items-center justify-between text-[10px] text-muted"><span>{isElectricity ? 'Điện năng' : 'Lượng nước'} 6 tháng gần đây</span><span>{unit}</span></div><div className="grid h-28 grid-cols-6 items-end gap-2">{readings.map((reading, index) => <button key={reading.label} type="button" onClick={() => setSelectedIndex(index)} aria-label={`Chọn ${reading.name}: ${reading.value.toLocaleString('vi-VN')} ${unit}`} aria-pressed={selectedIndex === index} className="flex h-full min-w-0 flex-col items-center justify-end gap-1"><span className="text-[9px] text-muted">{reading.value.toLocaleString('vi-VN')}</span><span className={`block w-full max-w-7 rounded-t-sm ${index === selectedIndex ? 'bg-navy' : isElectricity ? 'bg-amber-100' : 'bg-sky-100'}`} style={{ height: `${Math.max(18, Math.round(reading.value / maxValue * 72))}px` }}/><span className={`text-[9px] ${index === selectedIndex ? 'font-semibold text-navy' : 'text-muted'}`}>{reading.label}</span></button>)}</div></div>
    <div className="mt-3 border-t border-border pt-3 text-right"><button type="button" onClick={() => onDetails(kind, selectedIndex)} className="inline-flex items-center gap-1 text-xs font-semibold text-navy">Chi tiết <ChevronRight className="h-3.5 w-3.5"/></button></div>
  </section>;
}

function createDetailContent(request: DetailRequest): DetailContent {
  if (request.kind === 'invoice') {
    const invoice = request.invoice || pick(invoices,invoices.length - 1);
    return { title: `Hóa đơn ${invoice.month}`, subtitle: 'Chi tiết hóa đơn căn hộ A-205', rows: [
      { label: 'Trạng thái', value: invoice.paid ? 'Đã thanh toán' : 'Chưa thanh toán' }, { label: 'Hạn thanh toán', value: invoice.due },
      { label: 'Tiền điện', value: money(invoice.electricity) }, { label: 'Tiền nước', value: money(invoice.water) },
      { label: 'Phí quản lý và dịch vụ', value: money(invoice.service) }, { label: 'Tổng cộng', value: money(invoice.amount) },
    ], note: 'Thông tin hóa đơn là số liệu minh họa.' };
  }
  if (request.kind === 'contract') {
    const contract = request.contract || pick(contracts,0);
    return { title: contract.title, subtitle: contract.status, rows: [
      { label: 'Địa điểm', value: contract.location }, { label: 'Thời hạn', value: contract.period },
      { label: 'Giá thuê', value: contract.rent }, { label: 'Tiền đặt cọc', value: contract.deposit },
    ], note: 'Thông tin hợp đồng là số liệu minh họa.' };
  }
  if (request.kind === 'electricity' || request.kind === 'water') {
    const readings = request.kind === 'electricity' ? electricityByMonth : waterByMonth;
    const selected = pick(readings,request.monthIndex ?? readings.length - 1);
    const unit = request.kind === 'electricity' ? 'kWh' : 'm³';
    return { title: request.kind === 'electricity' ? 'Chi tiết điện năng' : 'Chi tiết lượng nước', subtitle: `${selected.name} · ${selected.value.toLocaleString('vi-VN')} ${unit}`, rows: readings.map(reading => ({ label: reading.name, value: `${reading.value.toLocaleString('vi-VN')} ${unit}` })), note: 'Lịch sử tiêu thụ là số liệu minh họa.' };
  }
  if (request.kind === 'maintenance') return { title: 'Bảo trì hệ thống nước', subtitle: 'Thông báo từ ban quản lý · HKDN Residence', rows: [{ label: 'Thời gian', value: '22/11 · 08:00–10:00' }, { label: 'Phạm vi', value: 'Tòa nhà HKDN Residence' }, { label: 'Ảnh hưởng', value: 'Nước có thể tạm ngưng trong thời gian bảo trì' }], note: 'Vui lòng chuẩn bị nước sinh hoạt trước thời gian bảo trì.' };
  if (request.kind === 'elevator') return { title: 'Kiểm tra thang máy', subtitle: 'Thông báo từ ban quản lý · HKDN Residence', rows: [{ label: 'Thời gian', value: '25/11 · 09:00–11:00' }, { label: 'Phạm vi', value: 'Thang máy số 2' }, { label: 'Lưu ý', value: 'Sử dụng thang máy số 1 trong thời gian kiểm tra' }] };
  if (request.kind === 'garbage') return { title: 'Lịch thu gom rác', subtitle: 'Thông báo cư dân', rows: [{ label: 'Thời gian', value: '18:00 hằng ngày' }, { label: 'Địa điểm', value: 'Khu tập kết rác tầng 1' }, { label: 'Lưu ý', value: 'Buộc kín túi rác trước khi mang xuống' }] };
  if (request.kind === 'building-rules') return { title: 'Cập nhật nội quy tòa nhà', subtitle: 'Thông báo từ ban quản lý', rows: [{ label: 'Áp dụng từ', value: '08/11/2026' }, { label: 'Phạm vi', value: 'Khu sinh hoạt chung' }, { label: 'Nội dung', value: 'Giữ vệ sinh và tuân thủ giờ sử dụng tiện ích' }] };
  return { title: 'Nhắc lịch thanh toán', subtitle: 'Hóa đơn tháng 11', rows: [{ label: 'Mã hóa đơn', value: 'T11-2026' }, { label: 'Số tiền', value: '1.245.000 ₫' }, { label: 'Hạn thanh toán', value: '20/11/2026' }, { label: 'Trạng thái', value: 'Chưa thanh toán' }], note: 'Thông tin nhắc lịch là số liệu minh họa.' };
}

function DetailModal({ request, onClose }: { request: DetailRequest; onClose: () => void }) {
  const content = createDetailContent(request);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  return <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4" onClick={onClose}>
    <section role="dialog" aria-modal="true" aria-labelledby="detail-modal-title" className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-lg bg-white p-5 shadow-xl sm:rounded-lg" onClick={event => event.stopPropagation()}>
      <div className="mb-4 flex items-start justify-between gap-3"><div><p className="text-[10px] font-medium uppercase tracking-wide text-muted">Chi tiết</p><h2 id="detail-modal-title" className="mt-1 text-lg font-semibold text-navy">{content.title}</h2><p className="mt-1 text-xs text-muted">{content.subtitle}</p></div><button type="button" onClick={onClose} aria-label="Đóng chi tiết" className="rounded-full p-2 text-muted hover:bg-slate-100"><X className="h-4 w-4"/></button></div>
      <dl className="divide-y divide-border border-y border-border">{content.rows.map(row => <div key={row.label} className="flex items-start justify-between gap-4 py-3 text-sm"><dt className="text-muted">{row.label}</dt><dd className="text-right font-medium text-charcoal">{row.value}</dd></div>)}</dl>
      {content.note && <p className="mt-4 rounded-sm bg-slate-50 p-3 text-xs leading-5 text-muted">{content.note}</p>}
      <button type="button" onClick={onClose} className="mt-4 w-full rounded-sm bg-navy py-2.5 text-sm font-semibold text-white">Đóng</button>
    </section>
  </div>;
}

function ResidentDashboard() {
  const user = usePortalSession();
  const [detail, setDetail] = useState<DetailRequest | null>(null);
  const [invoiceIndex, setInvoiceIndex] = useState(invoices.length - 1);
  const [residentData, setResidentData] = useState<ResidentDashboardData | null>(null);
  const [residentLoading, setResidentLoading] = useState(true);
  const [residentError, setResidentError] = useState('');
  const invoice = pick(invoices,invoiceIndex);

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
        if (mounted && !controller.signal.aborted) setResidentError(cause instanceof Error ? cause.message : 'Không tải được thông tin phòng.');
      } finally {
        if (mounted && !controller.signal.aborted) setResidentLoading(false);
      }
    };
    const refreshOnFocus = () => { void load(); };
    void load();
    const timer = window.setInterval(() => { void load(); }, 30_000);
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
  const roomStatus = !residentData?.hasCurrentContract ? 'Chưa có phòng'
    : residentData.startsOn && residentData.startsOn > todayValue ? 'Sắp thuê' : 'Đang thuê';

  return <div className="mx-auto max-w-lg space-y-4 pb-3">
    <section className="rounded-sm border border-border bg-white p-4 shadow-sm">
      {residentLoading ? <div className="space-y-3"><Skeleton className="h-5 w-2/3"/><Skeleton className="h-8 w-1/3"/><Skeleton className="h-4 w-full"/></div> : <>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-blue-50 text-navy"><Home className="h-5 w-5"/></span>
            <div><p className="text-[11px] font-medium uppercase tracking-wide text-muted">Căn hộ của bạn</p><h3 className="mt-0.5 text-2xl font-semibold text-navy">{residentData?.roomCode ?? 'Chưa được xếp phòng'}</h3></div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${roomStatus === 'Đang thuê' ? 'bg-emerald-50 text-emerald-700' : roomStatus === 'Sắp thuê' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${roomStatus === 'Đang thuê' ? 'bg-emerald-500' : roomStatus === 'Sắp thuê' ? 'bg-blue-500' : 'bg-slate-400'}`} />
            {roomStatus}
          </span>
        </div>
        {residentData?.hasCurrentContract ? <>
          <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-xs text-muted"><MapPin className="h-3.5 w-3.5 shrink-0"/>{residentData.facilityName} · {residentData.floorName}</div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs"><div><span className="text-muted">Sức chứa</span><p className="mt-1 font-medium text-charcoal">{residentData.occupantCount ?? 1}/{residentData.capacity ?? 1} người</p></div><div><span className="text-muted">Loại phòng</span><p className="mt-1 font-medium text-charcoal">{residentData.roomType ?? 'Phòng thuê'}</p></div>{residentData.areaSqm && <div><span className="text-muted">Diện tích</span><p className="mt-1 font-medium text-charcoal">{residentData.areaSqm} m²</p></div>}</div>
          {!!residentData.tenantNames?.length && <p className="mt-2 text-xs text-muted">Cư dân trong phòng: {residentData.tenantNames.join(', ')}</p>}
        </> : <p className="mt-3 border-t border-border pt-3 text-xs leading-5 text-muted">{residentError || 'Thông tin phòng sẽ hiển thị sau khi Admin tạo hợp đồng cho bạn.'}</p>}
      </>}
    </section>

    <section className="rounded-sm border border-border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-navy"/><h3 className="text-sm font-semibold text-charcoal">Thông tin hợp đồng thuê</h3></div>
      {residentLoading ? <div className="space-y-3"><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-4/5"/><Skeleton className="h-4 w-2/3"/></div>
        : residentData?.hasCurrentContract ? <>
          <p className="mb-3 border-b border-border pb-3 text-xs text-muted">Mã hợp đồng <strong className="ml-1 font-semibold text-charcoal">{residentData.contractNumber}</strong></p>
          <dl className="divide-y divide-border">{[
            ['Ngày bắt đầu', formatDate(residentData.startsOn)], ['Ngày hết hạn', formatDate(residentData.endsOn)],
            ['Tiền thuê mỗi tháng', formatMoney(residentData.rentAmountVnd)], ['Tiền cọc phòng', formatMoney(residentData.requiredDepositVnd)],
          ].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 py-2.5 text-xs"><dt className="text-muted">{label}</dt><dd className="text-right font-medium text-charcoal">{value}</dd></div>)}</dl>
        </> : <p className="text-xs leading-5 text-muted">{residentError || 'Chưa có hợp đồng đang thuê hoặc sắp bắt đầu.'}</p>}
    </section>

    <section className="rounded-sm border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-1.5 text-xs font-medium text-amber-800"><Receipt className="h-4 w-4"/>HÓA ĐƠN · {invoice.month}</div><p className="mt-2 text-2xl font-bold text-charcoal">{money(invoice.amount)}</p><p className="mt-1 text-xs text-amber-900/80">Hạn thanh toán {invoice.due}</p></div><div className="flex flex-col items-end gap-2"><label className="sr-only" htmlFor="invoice-month">Chọn kỳ hóa đơn</label><select id="invoice-month" value={invoiceIndex} onChange={event => setInvoiceIndex(Number(event.target.value))} className="max-w-28 rounded-sm border border-amber-200 bg-white px-2 py-1 text-[10px] text-charcoal">{invoices.map((item, index) => <option key={item.month} value={index}>{item.month}</option>)}</select></div></div>
      <div className="mt-3 flex items-center justify-between border-t border-amber-200 pt-3 text-xs"><span className="text-amber-900/80">Tiền điện + nước + dịch vụ</span><button type="button" onClick={() => setDetail({ kind: 'invoice', invoice })} className="inline-flex items-center gap-1 font-semibold text-navy">Chi tiết <ChevronRight className="h-3.5 w-3.5"/></button></div>
    </section>

    <UsageCard kind="electricity" readings={electricityByMonth} onDetails={(kind, monthIndex) => setDetail({ kind, monthIndex })}/>
    <UsageCard kind="water" readings={waterByMonth} onDetails={(kind, monthIndex) => setDetail({ kind, monthIndex })}/>

    <section className="rounded-sm border border-border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold text-charcoal">Thông báo mới</h3><span className="text-[10px] text-muted">{notifications.length} tin · cuộn xem thêm</span></div>
      <div className="max-h-[232px] overflow-y-auto overscroll-contain border-t border-border">{notifications.map(({ kind, title, preview, date, icon: Icon, color }) => <button key={title} type="button" onClick={() => setDetail({ kind })} className="flex w-full items-start gap-3 border-b border-border py-3 text-left last:border-b-0"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${color}`}><Icon className="h-4 w-4"/></span><span className="min-w-0 flex-1"><span className="block text-xs font-medium text-charcoal">{title}</span><span className="mt-0.5 block text-[11px] leading-4 text-muted">{preview}</span><span className="mt-1 block text-[10px] text-muted">{date}</span></span><span className="self-center text-xs font-semibold text-navy">Chi tiết</span></button>)}</div>
    </section>

    {detail && <DetailModal request={detail} onClose={() => setDetail(null)}/>}
  </div>;
}

export default function ResidentHomePage() {
  return <PortalSessionGate><ResidentPortalShell><ResidentDashboard /></ResidentPortalShell></PortalSessionGate>;
}
