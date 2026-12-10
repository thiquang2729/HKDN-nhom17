import {
  AdminTenantResolutionError,
  fetchWithSessionRefresh,
  resolveAdminTenantId,
} from './tenant-context';

const API = '/api/v1';

export class ReportsApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ReportsApiError';
  }
}

export interface ApiReportFilters {
  from?: string | undefined;
  to?: string | undefined;
  floor?: number | undefined;
  roomId?: string | undefined;
}

export interface ApiMonthlyReportResponse {
  facility: {
    id: string;
    name: string;
    address: string;
  };
  filters: {
    from: string | null;
    to: string | null;
    floor: number | null;
    roomId: string | null;
  };
  filterOptions: {
    floors: number[];
    rooms: Array<{ id: string; code: string; floor: number }>;
  };
  occupancy: {
    totalRooms: number;
    occupiedRooms: number;
    availableRooms: number;
    maintenanceRooms: number;
    occupancyRate: number;
    occupancyRatePct: number;
  };
  financials: {
    from: string | null;
    to: string | null;
    invoicedVnd: number;
    allocatedCollectionsVnd: number;
    receivedVnd: number;
    pendingExcessVnd: number;
    pendingExcessCount: number;
    outstandingVnd: number;
    overdueVnd: number;
    overdueInvoiceCount: number;
    invoiceCount: number;
    collectionRatePct: number;
    cashInflowVnd: number;
    cashOutflowVnd: number;
    expenseVnd: number;
    netCashVnd: number;
    repairExpenseVnd: number;
    depositExcludedVnd: number;
  };
  revenueBreakdown: Array<{
    key: 'rent' | 'electricity' | 'water' | 'services';
    label: string;
    amountVnd: number;
  }>;
  billingReconciliation: Array<{
    monthKey: string;
    month: string;
    issuedVnd: number;
    collectedVnd: number;
    outstandingVnd: number;
  }>;
  cashFlow: Array<{
    monthKey: string;
    month: string;
    inflowVnd: number;
    outflowVnd: number;
    netVnd: number;
  }>;
  utilityConsumption: {
    totalElectricityKwh: number;
    totalWaterCubicMeters: number;
    series: Array<{
      monthKey: string;
      month: string;
      electricityKwh: number;
      waterCubicMeters: number;
      isPeak: boolean;
    }>;
  };
  roomBreakdown: Array<{
    roomId: string;
    roomCode: string;
    floor: number;
    occupancyStatus: 'occupied' | 'available' | 'maintenance';
    invoicedVnd: number;
    allocatedVnd: number;
    outstandingVnd: number;
    electricityKwh: number;
    waterCubicMeters: number;
  }>;
  generatedAt: string;
}

export interface ApiReportPdfExportPayload {
  format: 'pdf';
  exportedBy: string;
  exportedAt: string;
  report: ApiMonthlyReportResponse;
}

async function resolveTenantId(): Promise<string> {
  try {
    return await resolveAdminTenantId();
  } catch (err) {
    if (err instanceof AdminTenantResolutionError) {
      throw new ReportsApiError(err.status, err.message);
    }
    throw new ReportsApiError(
      403,
      err instanceof Error ? err.message : 'Tài khoản chưa được gán vào cơ sở nào.',
    );
  }
}

function buildFilterSearchParams(filters?: ApiReportFilters): URLSearchParams {
  const query = new URLSearchParams();
  if (filters?.from) query.set('from', filters.from);
  if (filters?.to) query.set('to', filters.to);
  if (filters?.floor !== undefined) query.set('floor', String(filters.floor));
  if (filters?.roomId) query.set('roomId', filters.roomId);
  return query;
}

export async function fetchMonthlyReportApi(
  filters?: ApiReportFilters,
): Promise<ApiMonthlyReportResponse> {
  const tenantId = await resolveTenantId();
  const query = buildFilterSearchParams(filters);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await fetchWithSessionRefresh(`${API}/me/reports/monthly${suffix}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'X-Tenant-Id': tenantId,
    },
  });
  const body = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: ApiMonthlyReportResponse;
  } | null;
  if (!response.ok) {
    throw new ReportsApiError(
      response.status,
      body?.detail || 'Không thể tải báo cáo quản trị.',
    );
  }
  return body!.data!;
}

export async function downloadReportCsvApi(filters?: ApiReportFilters): Promise<{
  filename: string;
}> {
  const tenantId = await resolveTenantId();
  const query = buildFilterSearchParams(filters);
  query.set('format', 'csv');
  const response = await fetchWithSessionRefresh(`${API}/me/reports/export?${query.toString()}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'X-Tenant-Id': tenantId,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new ReportsApiError(
      response.status,
      body?.detail || 'Không thể xuất file CSV báo cáo.',
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const matched = disposition.match(/filename="?([^"]+)"?/i);
  const filename =
    matched?.[1] ?? `bao-cao-quan-tri-${new Date().toISOString().slice(0, 10)}.csv`;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);

  return { filename };
}

export async function fetchReportPdfPayloadApi(
  filters?: ApiReportFilters,
): Promise<ApiReportPdfExportPayload> {
  const tenantId = await resolveTenantId();
  const query = buildFilterSearchParams(filters);
  query.set('format', 'pdf');
  const response = await fetchWithSessionRefresh(`${API}/me/reports/export?${query.toString()}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'X-Tenant-Id': tenantId,
    },
  });
  const body = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: ApiReportPdfExportPayload;
  } | null;
  if (!response.ok) {
    throw new ReportsApiError(
      response.status,
      body?.detail || 'Không thể tạo bản in báo cáo PDF.',
    );
  }
  return body!.data!;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoneyForPrint(amountVnd: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amountVnd))} ₫`;
}

export function openPrintableReportPdf(payload: ApiReportPdfExportPayload): boolean {
  const popup = window.open('', '_blank', 'width=960,height=760');
  if (!popup) return false;

  const { report, exportedBy, exportedAt } = payload;
  const exportedDateText = new Date(exportedAt).toLocaleString('vi-VN');
  const filterParts = [
    report.filters.from ? `Từ ${report.filters.from}` : 'Từ đầu kỳ',
    report.filters.to ? `đến ${report.filters.to}` : 'đến hiện tại',
    report.filters.floor !== null ? `Tầng ${report.filters.floor}` : 'Tất cả tầng',
  ];

  const statusLabels: Record<'occupied' | 'available' | 'maintenance', string> = {
    occupied: 'Đang thuê',
    available: 'Trống',
    maintenance: 'Bảo trì',
  };

  const roomRowsHtml = report.roomBreakdown
    .map(
      (row) => `
      <tr>
        <td><strong>${escapeHtml(row.roomCode)}</strong></td>
        <td>Tầng ${row.floor}</td>
        <td>${statusLabels[row.occupancyStatus]}</td>
        <td class="num">${formatMoneyForPrint(row.invoicedVnd)}</td>
        <td class="num">${formatMoneyForPrint(row.allocatedVnd)}</td>
        <td class="num">${formatMoneyForPrint(row.outstandingVnd)}</td>
        <td class="num">${row.electricityKwh}</td>
        <td class="num">${row.waterCubicMeters}</td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Báo cáo quản trị - ${escapeHtml(report.facility.name)}</title>
  <style>
    body { font-family: 'Be Vietnam Pro', Arial, sans-serif; color: #26343D; margin: 28px; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px; color: #18364C; }
    .meta { color: #6E7B84; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .box { border: 1px solid #E4E8EA; border-radius: 6px; padding: 10px; }
    .box-label { font-size: 11px; color: #6E7B84; }
    .box-value { font-size: 15px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    h2 { font-size: 13px; margin: 18px 0 8px; color: #18364C; border-bottom: 1px solid #E4E8EA; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #E4E8EA; padding: 6px 8px; text-align: left; }
    th { background: #F6F7F8; font-weight: 600; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .footer { margin-top: 20px; font-size: 11px; color: #6E7B84; display: flex; justify-content: space-between; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <h1>Báo cáo Tổng hợp Vận hành &amp; Tài chính · ${escapeHtml(report.facility.name)}</h1>
  <div class="meta">
    ${escapeHtml(report.facility.address)}<br/>
    Phạm vi: ${escapeHtml(filterParts.join(' · '))} · Người xuất: ${escapeHtml(exportedBy)} · Lúc: ${escapeHtml(exportedDateText)}
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-label">Tỷ lệ lấp đầy</div>
      <div class="box-value">${report.occupancy.occupancyRatePct.toFixed(1)}% (${report.occupancy.occupiedRooms}/${report.occupancy.totalRooms})</div>
    </div>
    <div class="box">
      <div class="box-label">Tổng lập hóa đơn</div>
      <div class="box-value">${formatMoneyForPrint(report.financials.invoicedVnd)}</div>
    </div>
    <div class="box">
      <div class="box-label">Đã phân bổ / Thực thu</div>
      <div class="box-value">${formatMoneyForPrint(report.financials.allocatedCollectionsVnd)}</div>
      <div class="box-label">Thực thu: ${formatMoneyForPrint(report.financials.receivedVnd)}</div>
    </div>
    <div class="box">
      <div class="box-label">Công nợ tồn đọng</div>
      <div class="box-value">${formatMoneyForPrint(report.financials.outstandingVnd)}</div>
      <div class="box-label">Quá hạn: ${report.financials.overdueInvoiceCount} hóa đơn</div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-label">Thu sổ quỹ (không tính cọc)</div>
      <div class="box-value">${formatMoneyForPrint(report.financials.cashInflowVnd)}</div>
    </div>
    <div class="box">
      <div class="box-label">Chi vận hành &amp; sửa chữa</div>
      <div class="box-value">${formatMoneyForPrint(report.financials.cashOutflowVnd)}</div>
    </div>
    <div class="box">
      <div class="box-label">Dòng tiền ròng</div>
      <div class="box-value">${formatMoneyForPrint(report.financials.netCashVnd)}</div>
    </div>
    <div class="box">
      <div class="box-label">Điện / Nước thủ công</div>
      <div class="box-value">${report.utilityConsumption.totalElectricityKwh} kWh · ${report.utilityConsumption.totalWaterCubicMeters} m³</div>
    </div>
  </div>

  <h2>Chi tiết theo phòng</h2>
  <table>
    <thead>
      <tr>
        <th>Phòng</th>
        <th>Tầng</th>
        <th>Trạng thái</th>
        <th class="num">Lập hóa đơn</th>
        <th class="num">Đã phân bổ</th>
        <th class="num">Còn nợ</th>
        <th class="num">Điện (kWh)</th>
        <th class="num">Nước (m³)</th>
      </tr>
    </thead>
    <tbody>
      ${roomRowsHtml || '<tr><td colspan="8" style="text-align:center">Chưa có dữ liệu phòng trong phạm vi lọc.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <span>Tiền thừa chờ xử lý: ${formatMoneyForPrint(report.financials.pendingExcessVnd)} (${report.financials.pendingExcessCount} giao dịch)</span>
    <span>Tài liệu nội bộ · Chỉ dành cho Admin</span>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}

export type ApiAuditModuleKey =
  | 'rooms'
  | 'contracts'
  | 'utilities'
  | 'billing'
  | 'payments'
  | 'tickets'
  | 'notices'
  | 'settings'
  | 'compliance'
  | 'other';

export interface ApiAuditLogItem {
  id: string;
  action: string;
  actionLabel: string;
  module: ApiAuditModuleKey;
  moduleLabel: string;
  isSensitive: boolean;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  targetId: string | null;
  targetPath: string | null;
  createdAt: string;
}

export interface ApiAuditLogsFilters {
  from?: string | undefined;
  to?: string | undefined;
  module?: ApiAuditModuleKey | undefined;
  actorId?: string | undefined;
  q?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

export interface ApiAuditLogsResponse {
  items: ApiAuditLogItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  summary: {
    totalEvents: number;
    sensitiveEvents: number;
    uniqueActors: number;
    latestEventAt: string | null;
  };
  filterOptions: {
    actors: Array<{ id: string; name: string; email: string; role: string }>;
    modules: Array<{ key: ApiAuditModuleKey; label: string; count: number }>;
  };
}

function buildAuditFilterSearchParams(filters?: ApiAuditLogsFilters): URLSearchParams {
  const query = new URLSearchParams();
  if (filters?.from) query.set('from', filters.from);
  if (filters?.to) query.set('to', filters.to);
  if (filters?.module) query.set('module', filters.module);
  if (filters?.actorId) query.set('actorId', filters.actorId);
  if (filters?.q) query.set('q', filters.q);
  if (filters?.page !== undefined) query.set('page', String(filters.page));
  if (filters?.pageSize !== undefined) query.set('pageSize', String(filters.pageSize));
  return query;
}

export async function fetchAuditLogsApi(
  filters?: ApiAuditLogsFilters,
): Promise<ApiAuditLogsResponse> {
  const tenantId = await resolveTenantId();
  const query = buildAuditFilterSearchParams(filters);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await fetchWithSessionRefresh(`${API}/me/reports/audit-logs${suffix}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'X-Tenant-Id': tenantId,
    },
  });
  const body = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: ApiAuditLogsResponse;
  } | null;
  if (!response.ok) {
    throw new ReportsApiError(
      response.status,
      body?.detail || 'Không thể tải nhật ký kiểm toán hệ thống.',
    );
  }
  return body!.data!;
}

export interface ApiAuditTargetDetail {
  entityType: string;
  title: string;
  fields: Array<{ label: string; value: string }>;
}

export async function fetchAuditLogDetailApi(
  eventId: string,
): Promise<{ id: string; targetDetail: ApiAuditTargetDetail | null }> {
  const tenantId = await resolveTenantId();
  const response = await fetchWithSessionRefresh(
    `${API}/me/reports/audit-logs/${encodeURIComponent(eventId)}`,
    {
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'X-Tenant-Id': tenantId,
      },
    },
  );
  const body = (await response.json().catch(() => null)) as {
    detail?: string;
    data?: { id: string; targetDetail: ApiAuditTargetDetail | null };
  } | null;
  if (!response.ok) {
    throw new ReportsApiError(
      response.status,
      body?.detail || 'Không thể tải chi tiết sự kiện kiểm toán.',
    );
  }
  return body!.data!;
}

export async function downloadAuditLogsCsvApi(
  filters?: ApiAuditLogsFilters,
): Promise<{ filename: string }> {
  const tenantId = await resolveTenantId();
  const query = buildAuditFilterSearchParams(filters);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await fetchWithSessionRefresh(
    `${API}/me/reports/audit-logs/export${suffix}`,
    {
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'X-Tenant-Id': tenantId,
      },
    },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new ReportsApiError(
      response.status,
      body?.detail || 'Không thể xuất file CSV nhật ký kiểm toán.',
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const matched = disposition.match(/filename="?([^"]+)"?/i);
  const filename =
    matched?.[1] ?? `nhat-ky-audit-${new Date().toISOString().slice(0, 10)}.csv`;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);

  return { filename };
}
