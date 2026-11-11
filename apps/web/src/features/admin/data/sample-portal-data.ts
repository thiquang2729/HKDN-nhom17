export interface UtilitySeriesPoint {
  month: string;
  electricityKwh: number;
  waterCubicMeters: number;
  isPeak?: boolean;
}

export interface ManualReadingSampleItem {
  id: string;
  roomCode: string;
  utility: 'electricity' | 'water';
  periodLabel: string;
  previousValue: number;
  currentValue: number;
  consumption: number;
  unit: 'kWh' | 'm³';
  readAt: string;
  evidenceCode: string;
  lockedForBilling: boolean;
}

export interface BillingReconciliationPoint {
  month: string;
  issuedVnd: number;
  collectedVnd: number;
}

export interface CashFlowMonthlyPoint {
  month: string;
  inflowVnd: number;
  outflowVnd: number;
}

export interface InvoiceSampleItem {
  id: string;
  invoiceNumber: string;
  roomCode: string;
  primaryPayer: string;
  periodLabel: string;
  currentTotalVnd: number;
  priorDebtDisplayVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  dueOn: string;
  overdueDays: number;
  status: 'paid' | 'partially_paid' | 'issued' | 'overdue';
}

export interface CashLedgerSampleItem {
  id: string;
  occurredAt: string;
  direction: 'in' | 'out';
  category: string;
  description: string;
  detail: string;
  amountVnd: number;
  actorName: string;
  channelLabel: string;
  evidenceCode: string;
}

export interface RevenueBreakdownItem {
  key: 'rent' | 'electricity' | 'water' | 'services';
  label: string;
  amountVnd: number;
  fill: string;
}

export const FACILITY_SUMMARY = {
  name: 'HKDN Central',
  totalRooms: 25,
  activeContractsRooms: 21,
  reservedRooms: 2,
  occupiedAndReservedRooms: 23,
  occupancyRatePercent: 92.0,
  occupancyDeltaLabel: '+4.0% so với Quý 3',
  periodLabel: 'Kỳ T10/2026',
  quarterLabel: 'Quý 4/2026',
  totalBilledVnd: 218_450_000,
  totalCollectedVnd: 207_692_500,
  collectionRatePercent: 95.1,
  totalOutstandingVnd: 10_757_500,
  averageSixMonthRecoveryPercent: 98.8,
} as const;

export const UTILITY_SERIES_DATA: readonly UtilitySeriesPoint[] = [
  { month: 'T11/25', electricityKwh: 2410, waterCubicMeters: 138 },
  { month: 'T12/25', electricityKwh: 2280, waterCubicMeters: 134 },
  { month: 'T1/26', electricityKwh: 2350, waterCubicMeters: 136 },
  { month: 'T2/26', electricityKwh: 2190, waterCubicMeters: 129 },
  { month: 'T3/26', electricityKwh: 2540, waterCubicMeters: 142 },
  { month: 'T4/26', electricityKwh: 2790, waterCubicMeters: 149 },
  { month: 'T5/26', electricityKwh: 2940, waterCubicMeters: 154 },
  { month: 'T6/26', electricityKwh: 4680, waterCubicMeters: 224 },
  { month: 'T7/26', electricityKwh: 5310, waterCubicMeters: 248, isPeak: true },
  { month: 'T8/26', electricityKwh: 4720, waterCubicMeters: 228 },
  { month: 'T9/26', electricityKwh: 4090, waterCubicMeters: 201 },
  { month: 'T10/26', electricityKwh: 3820, waterCubicMeters: 192 },
];

export const MANUAL_READING_SAMPLE_ITEMS: readonly ManualReadingSampleItem[] = [
  {
    id: 'mr-1',
    roomCode: 'P.101',
    utility: 'electricity',
    periodLabel: 'T10/2026',
    previousValue: 12410,
    currentValue: 12625,
    consumption: 215,
    unit: 'kWh',
    readAt: '31/10/2026 17:20',
    evidenceCode: 'IMG_E_101_2610',
    lockedForBilling: true,
  },
  {
    id: 'mr-2',
    roomCode: 'P.101',
    utility: 'water',
    periodLabel: 'T10/2026',
    previousValue: 418,
    currentValue: 428,
    consumption: 10,
    unit: 'm³',
    readAt: '31/10/2026 17:22',
    evidenceCode: 'IMG_W_101_2610',
    lockedForBilling: true,
  },
  {
    id: 'mr-3',
    roomCode: 'P.204',
    utility: 'electricity',
    periodLabel: 'T10/2026',
    previousValue: 9840,
    currentValue: 10032,
    consumption: 192,
    unit: 'kWh',
    readAt: '31/10/2026 17:35',
    evidenceCode: 'IMG_E_204_2610',
    lockedForBilling: true,
  },
  {
    id: 'mr-4',
    roomCode: 'P.302',
    utility: 'electricity',
    periodLabel: 'T10/2026',
    previousValue: 15110,
    currentValue: 15360,
    consumption: 250,
    unit: 'kWh',
    readAt: '31/10/2026 17:48',
    evidenceCode: 'IMG_E_302_2610',
    lockedForBilling: true,
  },
  {
    id: 'mr-5',
    roomCode: 'P.305',
    utility: 'water',
    periodLabel: 'T10/2026',
    previousValue: 210,
    currentValue: 210,
    consumption: 0,
    unit: 'm³',
    readAt: '01/11/2026 09:05',
    evidenceCode: 'IMG_W_305_2611',
    lockedForBilling: false,
  },
];

export const BILLING_RECONCILIATION_SERIES: readonly BillingReconciliationPoint[] = [
  { month: 'T11/25', issuedVnd: 184_500_000, collectedVnd: 184_500_000 },
  { month: 'T12/25', issuedVnd: 188_200_000, collectedVnd: 187_100_000 },
  { month: 'T1/26', issuedVnd: 190_400_000, collectedVnd: 190_400_000 },
  { month: 'T2/26', issuedVnd: 186_900_000, collectedVnd: 185_200_000 },
  { month: 'T3/26', issuedVnd: 193_600_000, collectedVnd: 193_600_000 },
  { month: 'T4/26', issuedVnd: 196_100_000, collectedVnd: 195_300_000 },
  { month: 'T5/26', issuedVnd: 198_200_000, collectedVnd: 198_200_000 },
  { month: 'T6/26', issuedVnd: 204_500_000, collectedVnd: 201_900_000 },
  { month: 'T7/26', issuedVnd: 211_800_000, collectedVnd: 210_400_000 },
  { month: 'T8/26', issuedVnd: 212_400_000, collectedVnd: 209_100_000 },
  { month: 'T9/26', issuedVnd: 214_100_000, collectedVnd: 214_100_000 },
  { month: 'T10/26', issuedVnd: 218_450_000, collectedVnd: 207_692_500 },
];

export const INVOICE_SAMPLE_ITEMS: readonly InvoiceSampleItem[] = [
  {
    id: 'inv-101',
    invoiceNumber: 'INV-202610-101',
    roomCode: 'P.101',
    primaryPayer: 'Trần Minh Khôi',
    periodLabel: 'T10/2026',
    currentTotalVnd: 8_950_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_950_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-102',
    invoiceNumber: 'INV-202610-102',
    roomCode: 'P.102',
    primaryPayer: 'Lê Ngọc Mai',
    periodLabel: 'T10/2026',
    currentTotalVnd: 7_420_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_420_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-204',
    invoiceNumber: 'INV-202610-204',
    roomCode: 'P.204',
    primaryPayer: 'Nguyễn Gia Bảo',
    periodLabel: 'T10/2026',
    currentTotalVnd: 4_850_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 2_000_000,
    outstandingVnd: 2_850_000,
    dueOn: '12/11/2026',
    overdueDays: 0,
    status: 'partially_paid',
  },
  {
    id: 'inv-208',
    invoiceNumber: 'INV-202610-208',
    roomCode: 'P.208',
    primaryPayer: 'Phạm Thu Hà',
    periodLabel: 'T10/2026',
    currentTotalVnd: 2_487_500,
    priorDebtDisplayVnd: 0,
    paidVnd: 0,
    outstandingVnd: 2_487_500,
    dueOn: '12/11/2026',
    overdueDays: 0,
    status: 'issued',
  },
  {
    id: 'inv-302',
    invoiceNumber: 'INV-202610-302',
    roomCode: 'P.302',
    primaryPayer: 'Đặng Quốc Huy',
    periodLabel: 'T10/2026',
    currentTotalVnd: 5_420_000,
    priorDebtDisplayVnd: 1_200_000,
    paidVnd: 0,
    outstandingVnd: 5_420_000,
    dueOn: '05/11/2026',
    overdueDays: 6,
    status: 'overdue',
  },
  {
    id: 'inv-103',
    invoiceNumber: 'INV-202610-103',
    roomCode: 'P.103',
    primaryPayer: 'Hoàng Văn Long',
    periodLabel: 'T10/2026',
    currentTotalVnd: 8_250_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_250_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-105',
    invoiceNumber: 'INV-202610-105',
    roomCode: 'P.105',
    primaryPayer: 'Bùi Thị Thanh',
    periodLabel: 'T10/2026',
    currentTotalVnd: 7_890_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_890_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-106',
    invoiceNumber: 'INV-202610-106',
    roomCode: 'P.106',
    primaryPayer: 'Võ Minh Tuấn',
    periodLabel: 'T10/2026',
    currentTotalVnd: 9_120_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 9_120_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-201',
    invoiceNumber: 'INV-202610-201',
    roomCode: 'P.201',
    primaryPayer: 'Đỗ Thảo Nhi',
    periodLabel: 'T10/2026',
    currentTotalVnd: 8_640_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_640_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-202',
    invoiceNumber: 'INV-202610-202',
    roomCode: 'P.202',
    primaryPayer: 'Phan Đức Anh',
    periodLabel: 'T10/2026',
    currentTotalVnd: 7_950_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_950_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-203',
    invoiceNumber: 'INV-202610-203',
    roomCode: 'P.203',
    primaryPayer: 'Tạ Hải Yến',
    periodLabel: 'T10/2026',
    currentTotalVnd: 8_310_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_310_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-205',
    invoiceNumber: 'INV-202610-205',
    roomCode: 'P.205',
    primaryPayer: 'Lương Quang Vinh',
    periodLabel: 'T10/2026',
    currentTotalVnd: 8_780_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_780_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-206',
    invoiceNumber: 'INV-202610-206',
    roomCode: 'P.206',
    primaryPayer: 'Trịnh Bảo Trâm',
    periodLabel: 'T10/2026',
    currentTotalVnd: 7_680_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_680_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-301',
    invoiceNumber: 'INV-202610-301',
    roomCode: 'P.301',
    primaryPayer: 'Ngô Minh Triết',
    periodLabel: 'T10/2026',
    currentTotalVnd: 9_040_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 9_040_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
  {
    id: 'inv-303',
    invoiceNumber: 'INV-202610-303',
    roomCode: 'P.303',
    primaryPayer: 'Dương Khánh Linh',
    periodLabel: 'T10/2026',
    currentTotalVnd: 8_190_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_190_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    status: 'paid',
  },
];

export const CASH_FLOW_MONTHLY_SERIES: readonly CashFlowMonthlyPoint[] = [
  { month: 'T11/25', inflowVnd: 184_500_000, outflowVnd: 19_200_000 },
  { month: 'T12/25', inflowVnd: 187_100_000, outflowVnd: 21_500_000 },
  { month: 'T1/26', inflowVnd: 190_400_000, outflowVnd: 20_800_000 },
  { month: 'T2/26', inflowVnd: 185_200_000, outflowVnd: 18_400_000 },
  { month: 'T3/26', inflowVnd: 193_600_000, outflowVnd: 22_100_000 },
  { month: 'T4/26', inflowVnd: 195_300_000, outflowVnd: 20_950_000 },
  { month: 'T5/26', inflowVnd: 198_200_000, outflowVnd: 21_300_000 },
  { month: 'T6/26', inflowVnd: 201_900_000, outflowVnd: 24_600_000 },
  { month: 'T7/26', inflowVnd: 210_400_000, outflowVnd: 27_900_000 },
  { month: 'T8/26', inflowVnd: 209_100_000, outflowVnd: 25_400_000 },
  { month: 'T9/26', inflowVnd: 214_100_000, outflowVnd: 22_850_000 },
  { month: 'T10/26', inflowVnd: 207_692_500, outflowVnd: 23_880_000 },
];

export const CASH_LEDGER_SAMPLE_ITEMS: readonly CashLedgerSampleItem[] = [
  {
    id: 'cl-1',
    occurredAt: '02/11/2026 09:15',
    direction: 'in',
    category: 'Thu tiền hóa đơn',
    description: 'Tiền phòng & dịch vụ P.101',
    detail: 'Kỳ T10/2026 · INV-202610-101 · Cư dân: Trần Minh Khôi',
    amountVnd: 8_950_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chuyển khoản thủ công',
    evidenceCode: 'CK_101_88291',
  },
  {
    id: 'cl-2',
    occurredAt: '01/11/2026 14:40',
    direction: 'out',
    category: 'Chi vận hành',
    description: 'Tiền điện EVN toàn tòa nhà T10',
    detail: 'Mã trạm HKDN_CT · Hóa đơn điện lực tháng 10/2026',
    amountVnd: 16_450_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chứng từ chi thủ công',
    evidenceCode: 'EVN_HANOI_9912',
  },
  {
    id: 'cl-3',
    occurredAt: '31/10/2026 16:20',
    direction: 'in',
    category: 'Cọc hợp đồng',
    description: 'Tiền cọc hợp đồng P.104',
    detail: 'Hợp đồng thuê 12 tháng · Cư dân: Vũ Ngọc Anh',
    amountVnd: 18_400_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chuyển khoản thủ công',
    evidenceCode: 'CK_COC_18928',
  },
  {
    id: 'cl-4',
    occurredAt: '30/10/2026 10:05',
    direction: 'in',
    category: 'Thu một phần hóa đơn',
    description: 'Thu một phần hóa đơn P.204',
    detail: 'Kỳ T10/2026 · INV-202610-204 · Cư dân: Nguyễn Gia Bảo',
    amountVnd: 2_000_000,
    actorName: 'Quản lý vận hành',
    channelLabel: 'Tiền mặt',
    evidenceCode: 'PT_204_00142',
  },
  {
    id: 'cl-5',
    occurredAt: '30/10/2026 09:30',
    direction: 'in',
    category: 'Thu tiền hóa đơn',
    description: 'Tiền phòng & dịch vụ P.102',
    detail: 'Kỳ T10/2026 · INV-202610-102 · Cư dân: Lê Ngọc Mai',
    amountVnd: 7_420_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chuyển khoản thủ công',
    evidenceCode: 'CK_102_88105',
  },
  {
    id: 'cl-6',
    occurredAt: '29/10/2026 16:45',
    direction: 'out',
    category: 'Chi vận hành',
    description: 'Tiền nước sạch toàn tòa nhà T10',
    detail: 'Đồng hồ tổng HKDN_W01 · Hóa đơn cấp nước tháng 10/2026',
    amountVnd: 4_280_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chứng từ chi thủ công',
    evidenceCode: 'NUOC_CT_1044',
  },
  {
    id: 'cl-7',
    occurredAt: '29/10/2026 15:10',
    direction: 'in',
    category: 'Thu tiền hóa đơn',
    description: 'Tiền phòng & dịch vụ P.103',
    detail: 'Kỳ T10/2026 · INV-202610-103 · Cư dân: Hoàng Văn Long',
    amountVnd: 8_250_000,
    actorName: 'Quản lý vận hành',
    channelLabel: 'Chuyển khoản thủ công',
    evidenceCode: 'CK_103_88077',
  },
  {
    id: 'cl-8',
    occurredAt: '28/10/2026 14:00',
    direction: 'in',
    category: 'Thu tiền hóa đơn',
    description: 'Tiền phòng & dịch vụ P.105',
    detail: 'Kỳ T10/2026 · INV-202610-105 · Cư dân: Bùi Thị Thanh',
    amountVnd: 7_890_000,
    actorName: 'Quản lý vận hành',
    channelLabel: 'Tiền mặt',
    evidenceCode: 'PT_105_00138',
  },
  {
    id: 'cl-9',
    occurredAt: '28/10/2026 11:20',
    direction: 'in',
    category: 'Thu tiền hóa đơn',
    description: 'Tiền phòng & dịch vụ P.106',
    detail: 'Kỳ T10/2026 · INV-202610-106 · Cư dân: Võ Minh Tuấn',
    amountVnd: 9_120_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chuyển khoản thủ công',
    evidenceCode: 'CK_106_87990',
  },
  {
    id: 'cl-10',
    occurredAt: '27/10/2026 10:15',
    direction: 'out',
    category: 'Chi sửa chữa ticket',
    description: 'Sửa chữa chống thấm P.306',
    detail: 'Ticket TK-2026-014 · Chi phí tòa nhà chịu',
    amountVnd: 3_150_000,
    actorName: 'Quản trị viên',
    channelLabel: 'Chứng từ chi thủ công',
    evidenceCode: 'PC_TK_014_2710',
  },
];

export const REVENUE_BREAKDOWN_DATA: readonly RevenueBreakdownItem[] = [
  {
    key: 'rent',
    label: 'Tiền thuê phòng',
    amountVnd: 156_000_000,
    fill: 'var(--color-rent)',
  },
  {
    key: 'electricity',
    label: 'Tiền điện',
    amountVnd: 34_250_000,
    fill: 'var(--color-electricity)',
  },
  {
    key: 'water',
    label: 'Tiền nước',
    amountVnd: 11_400_000,
    fill: 'var(--color-water)',
  },
  {
    key: 'services',
    label: 'Dịch vụ & phụ thu',
    amountVnd: 16_800_000,
    fill: 'var(--color-services)',
  },
];

