import { describe, expect, it } from 'vitest';
import {
  buildBillingReconciliationSeries,
  buildCashFlowSeries,
  buildFinancialSummary,
  buildOccupancyReport,
  buildReportCsv,
  buildRevenueBreakdown,
  buildRoomPerformanceBreakdown,
  buildUtilityConsumptionSeries,
  isDepositLedgerEntry,
  type MonthlyManagementReport,
  type ReportCashLedgerInput,
  type ReportInvoiceInput,
  type ReportMeterReadingInput,
  type ReportPaymentInput,
  type ReportRoomInput,
} from './reports.domain.js';

describe('reports.domain (FR.07.1.1)', () => {
  const rooms: ReportRoomInput[] = [
    { id: 'r1', code: 'P101', floor: 1, capacity: 2, operationalStatus: 'available', activeContractCount: 1 },
    { id: 'r2', code: 'P102', floor: 1, capacity: 2, operationalStatus: 'available', activeContractCount: 0 },
    { id: 'r3', code: 'P201', floor: 2, capacity: 2, operationalStatus: 'maintenance', activeContractCount: 0 },
    { id: 'r4', code: 'P202', floor: 2, capacity: 2, operationalStatus: 'inactive', activeContractCount: 0 },
  ];

  const invoices: ReportInvoiceInput[] = [
    {
      id: 'inv-1',
      roomId: 'r1',
      roomCode: 'P101',
      billingPeriodCode: '2026-11',
      issuedAt: new Date('2026-11-01T00:00:00Z'),
      dueOn: new Date('2026-11-10T00:00:00Z'),
      status: 'paid',
      currentTotalVnd: 5_000_000,
      paidVnd: 5_000_000,
      outstandingVnd: 0,
      lines: [
        { kind: 'rent', amountVnd: 4_000_000 },
        { kind: 'electricity', amountVnd: 700_000 },
        { kind: 'water', amountVnd: 150_000 },
        { kind: 'service', amountVnd: 150_000 },
      ],
    },
    {
      id: 'inv-2',
      roomId: 'r2',
      roomCode: 'P102',
      billingPeriodCode: '2026-11',
      issuedAt: new Date('2026-11-02T00:00:00Z'),
      dueOn: new Date('2026-11-10T00:00:00Z'),
      status: 'partially_paid',
      currentTotalVnd: 4_500_000,
      paidVnd: 2_000_000,
      outstandingVnd: 2_500_000,
      lines: [
        { kind: 'rent', amountVnd: 4_000_000 },
        { kind: 'surcharge', amountVnd: 500_000 },
      ],
    },
    {
      id: 'inv-void',
      roomId: 'r2',
      roomCode: 'P102',
      billingPeriodCode: '2026-11',
      issuedAt: new Date('2026-11-03T00:00:00Z'),
      dueOn: new Date('2026-11-10T00:00:00Z'),
      status: 'void',
      currentTotalVnd: 9_999_000,
      paidVnd: 0,
      outstandingVnd: 9_999_000,
      lines: [{ kind: 'rent', amountVnd: 9_999_000 }],
    },
    {
      id: 'inv-draft',
      roomId: 'r1',
      roomCode: 'P101',
      billingPeriodCode: '2026-12',
      issuedAt: new Date('2026-12-01T00:00:00Z'),
      dueOn: new Date('2026-12-10T00:00:00Z'),
      status: 'draft',
      currentTotalVnd: 3_000_000,
      paidVnd: 0,
      outstandingVnd: 3_000_000,
      lines: [{ kind: 'rent', amountVnd: 3_000_000 }],
    },
  ];

  const payments: ReportPaymentInput[] = [
    {
      id: 'pay-1',
      invoiceId: 'inv-1',
      roomId: 'r1',
      amountVnd: 5_300_000,
      allocatedVnd: 5_000_000,
      excessVnd: 300_000,
      excessResolved: false,
      receivedAt: new Date('2026-11-05T10:00:00Z'),
    },
    {
      id: 'pay-2',
      invoiceId: 'inv-2',
      roomId: 'r2',
      amountVnd: 2_000_000,
      allocatedVnd: 2_000_000,
      excessVnd: 0,
      excessResolved: false,
      receivedAt: new Date('2026-11-08T10:00:00Z'),
    },
  ];

  const ledger: ReportCashLedgerInput[] = [
    {
      id: 'l1',
      occurredAt: new Date('2026-11-05T10:00:00Z'),
      direction: 'in',
      category: 'Thu tiền hóa đơn',
      description: 'Thu hóa đơn P101',
      amountVnd: 5_300_000,
      sourceInvoiceId: 'inv-1',
      sourcePaymentId: 'pay-1',
      sourceTicketId: null,
    },
    {
      id: 'l2',
      occurredAt: new Date('2026-11-06T10:00:00Z'),
      direction: 'in',
      category: 'Tiền cọc giữ chỗ',
      description: 'Thu tiền cọc phòng P102',
      amountVnd: 4_000_000,
      sourceInvoiceId: null,
      sourcePaymentId: null,
      sourceTicketId: null,
    },
    {
      id: 'l3',
      occurredAt: new Date('2026-11-09T10:00:00Z'),
      direction: 'out',
      category: 'Chi phí sửa chữa',
      description: 'Sửa ống nước P101',
      amountVnd: 450_000,
      sourceInvoiceId: null,
      sourcePaymentId: null,
      sourceTicketId: 'tkt-1',
    },
  ];

  const readings: ReportMeterReadingInput[] = [
    {
      id: 'm1',
      roomId: 'r1',
      utility: 'electricity',
      consumption: 210,
      readAt: new Date('2026-11-01T00:00:00Z'),
      billingPeriodCode: '2026-11',
    },
    {
      id: 'm2',
      roomId: 'r1',
      utility: 'water',
      consumption: 12.5,
      readAt: new Date('2026-11-01T00:00:00Z'),
      billingPeriodCode: '2026-11',
    },
    {
      id: 'm3',
      roomId: 'r2',
      utility: 'electricity',
      consumption: 140,
      readAt: new Date('2026-10-01T00:00:00Z'),
      billingPeriodCode: '2026-10',
    },
  ];

  it('tính đúng tỷ lệ lấp đầy và bỏ qua phòng inactive', () => {
    const occ = buildOccupancyReport(rooms);
    expect(occ.totalRooms).toBe(3);
    expect(occ.occupiedRooms).toBe(1);
    expect(occ.availableRooms).toBe(1);
    expect(occ.maintenanceRooms).toBe(1);
    expect(occ.occupancyRatePct).toBe(33.3);
  });

  it('phân biệt rõ tổng hóa đơn, tiền đã phân bổ, tiền thực thu, tiền thừa chờ xử lý và loại trừ cọc', () => {
    expect(isDepositLedgerEntry(ledger[1]!)).toBe(true);
    expect(isDepositLedgerEntry(ledger[0]!)).toBe(false);

    const summary = buildFinancialSummary(invoices, payments, ledger, {
      today: new Date('2026-11-20T00:00:00Z'),
    });

    // Loại trừ inv-void và inv-draft
    expect(summary.invoiceCount).toBe(2);
    expect(summary.invoicedVnd).toBe(9_500_000);
    expect(summary.allocatedCollectionsVnd).toBe(7_000_000);
    expect(summary.receivedVnd).toBe(7_300_000);
    expect(summary.pendingExcessVnd).toBe(300_000);
    expect(summary.pendingExcessCount).toBe(1);
    expect(summary.outstandingVnd).toBe(2_500_000);
    expect(summary.overdueVnd).toBe(2_500_000);
    expect(summary.overdueInvoiceCount).toBe(1);
    // Tiền cọc 4.000.000 bị tách ra khỏi cashInflowVnd
    expect(summary.cashInflowVnd).toBe(5_300_000);
    expect(summary.depositExcludedVnd).toBe(4_000_000);
    expect(summary.cashOutflowVnd).toBe(450_000);
    expect(summary.repairExpenseVnd).toBe(450_000);
    expect(summary.depositReceivedVnd).toBe(4_000_000);
    expect(summary.depositRefundedVnd).toBe(0);
    expect(summary.expenseBreakdown.map((item) => item.amountVnd)).toEqual([450_000]);
    expect(summary.netCashVnd).toBe(4_850_000);
  });

  it('tách hoàn cọc và các loại dịch vụ khỏi nhóm còn lại', () => {
    const refund: ReportCashLedgerInput = {
      ...ledger[1]!, id: 'refund', direction: 'out', category: 'Hoàn cọc', amountVnd: 500_000,
    };
    const summary = buildFinancialSummary(invoices, payments, [...ledger, refund]);
    expect(summary.depositRefundedVnd).toBe(500_000);
    expect(summary.cashOutflowVnd).toBe(450_000);

    const lines = [
      { kind: 'service', description: 'Tiền giữ xe (2026-10) [chia 1/2 HĐ phòng]', amountVnd: 50_000 },
      { kind: 'service', description: 'Tiền giữ xe (2026-11)', amountVnd: 100_000 },
      { kind: 'service', description: 'Tiền WiFi (2026-11)', amountVnd: 100_000 },
    ];
    const breakdown = buildRevenueBreakdown([{ ...invoices[0]!, lines }]);
    expect(breakdown.filter((item) => item.amountVnd > 0).map(({ label, amountVnd }) => [label, amountVnd]))
      .toEqual([['Tiền giữ xe', 150_000], ['Tiền WiFi', 100_000]]);
  });

  it('tổng hợp đúng cơ cấu hóa đơn, chuỗi 6 tháng đối soát/dòng tiền/điện nước và chi tiết phòng', () => {
    const breakdown = buildRevenueBreakdown(invoices);
    expect(breakdown.find((b) => b.key === 'rent')?.amountVnd).toBe(8_000_000);
    expect(breakdown.find((b) => b.key === 'electricity')?.amountVnd).toBe(700_000);
    expect(breakdown.find((b) => b.key === 'water')?.amountVnd).toBe(150_000);
    expect(breakdown.find((b) => b.key === 'services')?.amountVnd).toBe(650_000);

    const recon = buildBillingReconciliationSeries(invoices, new Date('2026-11-20T00:00:00Z'), 6);
    expect(recon).toHaveLength(6);
    expect(recon[recon.length - 1]?.issuedVnd).toBe(9_500_000);

    const cashSeries = buildCashFlowSeries(ledger, new Date('2026-11-20T00:00:00Z'), 6);
    expect(cashSeries).toHaveLength(6);
    expect(cashSeries[cashSeries.length - 1]?.inflowVnd).toBe(5_300_000);

    const util = buildUtilityConsumptionSeries(readings, new Date('2026-11-20T00:00:00Z'), 6);
    expect(util.totalElectricityKwh).toBe(350);
    expect(util.totalWaterCubicMeters).toBe(12.5);
    expect(util.series.find((s) => s.monthKey === '2026-11')?.isPeak).toBe(true);

    const roomRows = buildRoomPerformanceBreakdown(rooms, invoices, readings);
    expect(roomRows).toHaveLength(3);
    expect(roomRows[0]?.roomCode).toBe('P101');
    expect(roomRows[0]?.electricityKwh).toBe(210);
  });

  it('xuất CSV có UTF-8 BOM và đầy đủ số liệu', () => {
    const report: MonthlyManagementReport = {
      facility: { id: 'org-1', name: 'HKDN Nhà trọ Minh Khai', address: '123 Minh Khai' },
      filters: { from: '2026-11-01', to: '2026-11-30', floor: null, roomId: null },
      filterOptions: { floors: [1, 2], rooms: [] },
      occupancy: buildOccupancyReport(rooms),
      financials: buildFinancialSummary(invoices, payments, ledger),
      revenueBreakdown: buildRevenueBreakdown(invoices),
      billingReconciliation: buildBillingReconciliationSeries(invoices),
      cashFlow: buildCashFlowSeries(ledger),
      utilityConsumption: buildUtilityConsumptionSeries(readings),
      roomBreakdown: buildRoomPerformanceBreakdown(rooms, invoices, readings),
      generatedAt: '2026-11-25T07:00:00.000Z',
    };
    const csv = buildReportCsv(report);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('BÁO CÁO QUẢN TRỊ VẬN HÀNH & TÀI CHÍNH');
    expect(csv).toContain('P101');
    expect(csv).toContain('9500000');

    // L2: Chống Excel Formula Injection (=, +, -, @, khoảng trắng đầu)
    const formulaReport: MonthlyManagementReport = {
      ...report,
      facility: {
        id: 'org-1',
        name: '=CMD|\'/C calc\'!A0',
        address: '  +HYPERLINK("http://evil.example")',
      },
    };
    const safeCsv = buildReportCsv(formulaReport);
    expect(safeCsv).toContain("'=CMD|'/C calc'!A0");
    expect(safeCsv).toContain('"\'  +HYPERLINK(""http://evil.example"")"');
  });

  it('không làm lệch allocatedCollectionsVnd khi lọc khoảng ngày có 0 khoản thu và xử lý đúng bù trừ/hoàn tiền thừa (C5, C6, C7)', () => {
    // Hóa đơn lập tháng 10 đã thu ở tháng 11 -> khi lọc riêng tháng 10 (payments = []), allocatedCollectionsVnd phải = 0
    const octSummary = buildFinancialSummary(
      [
        {
          id: 'inv-oct',
          roomId: 'r1',
          roomCode: 'P101',
          billingPeriodCode: '2026-10',
          issuedAt: new Date('2026-10-02T00:00:00Z'),
          dueOn: new Date('2026-10-10T00:00:00Z'),
          status: 'issued',
          currentTotalVnd: 5_000_000,
          paidVnd: 0,
          outstandingVnd: 5_000_000,
          lines: [{ kind: 'rent', amountVnd: 5_000_000 }],
        },
      ],
      [],
      [
        {
          id: 'led-err',
          occurredAt: new Date('2026-10-15T00:00:00Z'),
          direction: 'out',
          category: 'Chi vận hành',
          description: 'Nhập nhầm 1 triệu',
          amountVnd: 1_000_000,
          sourceInvoiceId: null,
          sourcePaymentId: null,
          sourceTicketId: null,
          adjustedFromId: null,
        },
        {
          id: 'led-adj',
          occurredAt: new Date('2026-10-15T01:00:00Z'),
          direction: 'in',
          category: 'Điều chỉnh bù trừ',
          description: 'Bù trừ nhập nhầm 1 triệu',
          amountVnd: 1_000_000,
          sourceInvoiceId: null,
          sourcePaymentId: null,
          sourceTicketId: null,
          adjustedFromId: 'led-err',
        },
      ],
      { from: '2026-10-01', to: '2026-10-31' },
    );

    expect(octSummary.invoicedVnd).toBe(5_000_000);
    expect(octSummary.allocatedCollectionsVnd).toBe(0);
    expect(octSummary.outstandingVnd).toBe(5_000_000);
    expect(octSummary.collectionRatePct).toBe(0);
    // Offset cancels out expense instead of inflating both inflow & outflow to 1M
    expect(octSummary.cashInflowVnd).toBe(0);
    expect(octSummary.cashOutflowVnd).toBe(0);
    expect(octSummary.netCashVnd).toBe(0);

    // Deposit offset entry with generic category traces back to deposit root via adjustedFromId (H13)
    const depositOffsetSummary = buildFinancialSummary(
      [],
      [],
      [
        {
          id: 'dep-in',
          occurredAt: new Date('2026-10-05T00:00:00Z'),
          direction: 'in',
          category: 'Tiền cọc hợp đồng',
          description: 'Thu tiền đặt cọc P101',
          amountVnd: 5_000_000,
          sourceInvoiceId: null,
          sourcePaymentId: null,
          sourceTicketId: null,
          adjustedFromId: null,
        },
        {
          id: 'dep-adj-out',
          occurredAt: new Date('2026-10-06T00:00:00Z'),
          direction: 'out',
          category: 'Điều chỉnh bù trừ',
          description: 'Hoàn trả khoản nhập nhầm',
          amountVnd: 5_000_000,
          sourceInvoiceId: null,
          sourcePaymentId: null,
          sourceTicketId: null,
          adjustedFromId: 'dep-in',
        },
      ],
      { from: '2026-10-01', to: '2026-10-31' },
    );
    expect(depositOffsetSummary.depositExcludedVnd).toBe(0);
    expect(depositOffsetSummary.cashOutflowVnd).toBe(0);
    expect(depositOffsetSummary.netCashVnd).toBe(0);
  });
});
