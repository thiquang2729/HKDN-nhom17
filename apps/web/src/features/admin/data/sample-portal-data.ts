export type UtilityKind = 'electricity' | 'water';
export type ReadingPurpose = 'period_close' | 'move_out';
export type PaymentChannel = 'cash' | 'bank_manual';
export type PricingMethod = 'fixed' | 'tiered';
export type ServiceBillingBasis = 'per_room' | 'per_resident' | 'per_vehicle';

export interface PropertySettingsSampleItem {
  id: 1;
  name: string;
  address: string;
  timezone: string;
  billingCloseDay: number;
  dueDays: number;
  updatedAt: string;
}

export interface FloorSampleItem {
  id: string;
  name: string;
  sortOrder: number;
  roomCount: number;
}

export interface TariffTierSampleItem {
  id: string;
  tariffPlanId: string;
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  unitPriceVnd: number;
}

export interface TariffPlanSampleItem {
  id: string;
  utility: UtilityKind;
  name: string;
  pricingMethod: PricingMethod;
  validFrom: string;
  validTo: string | null;
  version: number;
  usedOnIssuedInvoice: boolean;
}

export interface ServiceSampleItem {
  id: string;
  code: string;
  name: string;
  billingBasis: ServiceBillingBasis;
  active: boolean;
  referencedByContract: boolean;
}

export interface ServiceRateSampleItem {
  id: string;
  serviceId: string;
  validFrom: string;
  validTo: string | null;
  amountVnd: number;
  usedOnIssuedInvoice: boolean;
}

export interface UtilitySeriesPoint {
  month: string;
  electricityKwh: number;
  waterCubicMeters: number;
  isPeak?: boolean;
}

export interface ManualReadingSampleItem {
  id: string;
  roomCode: string;
  utility: UtilityKind;
  purpose: ReadingPurpose;
  billingPeriodId?: string | undefined;
  periodLabel: string;
  contractCode?: string | undefined;
  previousReadingId?: string | undefined;
  previousValue: number;
  currentValue: number;
  consumption: number;
  unit: 'kWh' | 'm³';
  readAt: string;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  lockedForBilling: boolean;
  actorName: string;
  auditNote?: string | undefined;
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

export interface InvoiceMeterEvidence {
  readingId: string;
  utility: UtilityKind;
  previousValue: number;
  currentValue: number;
  consumption: number;
  unit: 'kWh' | 'm³';
  readAt: string;
  evidenceCode: string;
  evidencePreviewUrl?: string | undefined;
}

export interface InvoiceLineItem {
  id: string;
  kind: 'rent' | 'electricity' | 'water' | 'service' | 'surcharge';
  description: string;
  quantity: number;
  unitLabel: string;
  unitPriceVnd: number;
  amountVnd: number;
  meterEvidence?: InvoiceMeterEvidence | null | undefined;
}

export interface ManualPaymentRecord {
  id: string;
  channel: PaymentChannel;
  amountVnd: number;
  allocatedVnd: number;
  excessVnd: number;
  receivedAt: string;
  reason: string;
  externalReference?: string | undefined;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  actorName: string;
  excessResolved?: boolean | undefined;
  excessResolutionNote?: string | undefined;
}

export interface InvoiceSampleItem {
  id: string;
  invoiceNumber: string;
  roomCode: string;
  contractCode: string;
  primaryPayer: string;
  billingPeriodId: string;
  periodLabel: string;
  issuedAt: string;
  currentTotalVnd: number;
  priorDebtDisplayVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  dueOn: string;
  overdueDays: number;
  version: number;
  status: 'paid' | 'partially_paid' | 'issued' | 'overdue' | 'void';
  lines: InvoiceLineItem[];
  payments: ManualPaymentRecord[];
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
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  sourceInvoiceNumber?: string | undefined;
}

export interface RevenueBreakdownItem {
  key: 'rent' | 'electricity' | 'water' | 'services';
  label: string;
  amountVnd: number;
  fill: string;
}

export interface BillingPeriodSampleItem {
  id: string;
  code: string;
  label: string;
  dueOn: string;
}

export interface RoomContractSampleItem {
  roomCode: string;
  contractCode: string;
  primaryPayer: string;
  rentVnd: number;
  serviceVnd: number;
  initialElectricityIndex: number;
  initialWaterIndex: number;
}

export const SAMPLE_TARIFFS = {
  electricityVndPerKwh: 3_500,
  waterVndPerM3: 22_000,
} as const;

export const SAMPLE_BILLING_PERIODS: readonly BillingPeriodSampleItem[] = [
  {
    id: 'bp-2026-10',
    code: 'T10/2026',
    label: 'Kỳ T10/2026 (bổ sung phòng chưa chốt)',
    dueOn: '12/11/2026',
  },
  {
    id: 'bp-2026-11',
    code: 'T11/2026',
    label: 'Kỳ T11/2026 (chuẩn bị phát hành)',
    dueOn: '05/12/2026',
  },
];

export const SAMPLE_ROOM_CONTRACTS: readonly RoomContractSampleItem[] = [
  {
    roomCode: 'P.101',
    contractCode: 'HD-2026-101',
    primaryPayer: 'Trần Minh Khôi',
    rentVnd: 7_500_000,
    serviceVnd: 477_500,
    initialElectricityIndex: 12_410,
    initialWaterIndex: 418,
  },
  {
    roomCode: 'P.102',
    contractCode: 'HD-2026-102',
    primaryPayer: 'Lê Ngọc Mai',
    rentVnd: 6_400_000,
    serviceVnd: 320_000,
    initialElectricityIndex: 8_240,
    initialWaterIndex: 312,
  },
  {
    roomCode: 'P.204',
    contractCode: 'HD-2026-204',
    primaryPayer: 'Nguyễn Gia Bảo',
    rentVnd: 3_800_000,
    serviceVnd: 202_000,
    initialElectricityIndex: 9_840,
    initialWaterIndex: 274,
  },
  {
    roomCode: 'P.208',
    contractCode: 'HD-2026-208',
    primaryPayer: 'Phạm Thu Hà',
    rentVnd: 2_000_000,
    serviceVnd: 150_000,
    initialElectricityIndex: 4_120,
    initialWaterIndex: 128,
  },
  {
    roomCode: 'P.302',
    contractCode: 'HD-2026-302',
    primaryPayer: 'Đặng Quốc Huy',
    rentVnd: 4_100_000,
    serviceVnd: 247_000,
    initialElectricityIndex: 15_110,
    initialWaterIndex: 365,
  },
  {
    roomCode: 'P.304',
    contractCode: 'HD-2026-304',
    primaryPayer: 'Lê Hải Nam',
    rentVnd: 5_200_000,
    serviceVnd: 300_000,
    initialElectricityIndex: 6_420,
    initialWaterIndex: 185,
  },
  {
    roomCode: 'P.305',
    contractCode: 'HD-2026-305',
    primaryPayer: 'Nguyễn Minh Anh',
    rentVnd: 5_000_000,
    serviceVnd: 300_000,
    initialElectricityIndex: 7_910,
    initialWaterIndex: 210,
  },
  {
    roomCode: 'P.306',
    contractCode: 'HD-2026-306',
    primaryPayer: 'Trần Hoàng Phúc',
    rentVnd: 5_500_000,
    serviceVnd: 300_000,
    initialElectricityIndex: 10_200,
    initialWaterIndex: 305,
  },
];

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
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 12410,
    currentValue: 12625,
    consumption: 215,
    unit: 'kWh',
    readAt: '31/10/2026 17:20',
    evidenceCode: 'IMG_E_101_2610',
    lockedForBilling: true,
    actorName: 'Quản lý vận hành',
  },
  {
    id: 'mr-2',
    roomCode: 'P.101',
    utility: 'water',
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 418,
    currentValue: 428,
    consumption: 10,
    unit: 'm³',
    readAt: '31/10/2026 17:22',
    evidenceCode: 'IMG_W_101_2610',
    lockedForBilling: true,
    actorName: 'Quản lý vận hành',
  },
  {
    id: 'mr-3',
    roomCode: 'P.204',
    utility: 'electricity',
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 9840,
    currentValue: 10032,
    consumption: 192,
    unit: 'kWh',
    readAt: '31/10/2026 17:35',
    evidenceCode: 'IMG_E_204_2610',
    lockedForBilling: true,
    actorName: 'Quản lý vận hành',
  },
  {
    id: 'mr-4',
    roomCode: 'P.302',
    utility: 'electricity',
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 15110,
    currentValue: 15360,
    consumption: 250,
    unit: 'kWh',
    readAt: '31/10/2026 17:48',
    evidenceCode: 'IMG_E_302_2610',
    lockedForBilling: true,
    actorName: 'Quản lý vận hành',
  },
  {
    id: 'mr-5',
    roomCode: 'P.305',
    utility: 'water',
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 210,
    currentValue: 216,
    consumption: 6,
    unit: 'm³',
    readAt: '01/11/2026 09:05',
    evidenceCode: 'IMG_W_305_2611',
    lockedForBilling: false,
    actorName: 'Quản lý vận hành',
  },
  {
    id: 'mr-6',
    roomCode: 'P.306',
    utility: 'electricity',
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 10200,
    currentValue: 10380,
    consumption: 180,
    unit: 'kWh',
    readAt: '01/11/2026 09:15',
    evidenceCode: 'IMG_E_306_2611',
    lockedForBilling: false,
    actorName: 'Quản lý vận hành',
  },
  {
    id: 'mr-7',
    roomCode: 'P.306',
    utility: 'water',
    purpose: 'period_close',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    previousValue: 305,
    currentValue: 314,
    consumption: 9,
    unit: 'm³',
    readAt: '01/11/2026 09:16',
    evidenceCode: 'IMG_W_306_2611',
    lockedForBilling: false,
    actorName: 'Quản lý vận hành',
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

function buildDefaultLines(params: {
  idPrefix: string;
  currentTotalVnd: number;
  electricityKwh: number;
  electricityPrev: number;
  electricityEvidenceCode: string;
  waterM3: number;
  waterPrev: number;
  waterEvidenceCode: string;
  readAt: string;
  serviceVnd: number;
}): InvoiceLineItem[] {
  const elecVnd = params.electricityKwh * SAMPLE_TARIFFS.electricityVndPerKwh;
  const waterVnd = params.waterM3 * SAMPLE_TARIFFS.waterVndPerM3;
  const rentVnd = Math.max(0, params.currentTotalVnd - elecVnd - waterVnd - params.serviceVnd);
  return [
    {
      id: `${params.idPrefix}-rent`,
      kind: 'rent',
      description: 'Tiền thuê phòng theo hợp đồng',
      quantity: 1,
      unitLabel: 'tháng',
      unitPriceVnd: rentVnd,
      amountVnd: rentVnd,
      meterEvidence: null,
    },
    {
      id: `${params.idPrefix}-elec`,
      kind: 'electricity',
      description: 'Tiền điện tiêu thụ theo đồng hồ',
      quantity: params.electricityKwh,
      unitLabel: 'kWh',
      unitPriceVnd: SAMPLE_TARIFFS.electricityVndPerKwh,
      amountVnd: elecVnd,
      meterEvidence: {
        readingId: `${params.idPrefix}-mr-e`,
        utility: 'electricity',
        previousValue: params.electricityPrev,
        currentValue: params.electricityPrev + params.electricityKwh,
        consumption: params.electricityKwh,
        unit: 'kWh',
        readAt: params.readAt,
        evidenceCode: params.electricityEvidenceCode,
      },
    },
    {
      id: `${params.idPrefix}-water`,
      kind: 'water',
      description: 'Tiền nước tiêu thụ theo đồng hồ',
      quantity: params.waterM3,
      unitLabel: 'm³',
      unitPriceVnd: SAMPLE_TARIFFS.waterVndPerM3,
      amountVnd: waterVnd,
      meterEvidence: {
        readingId: `${params.idPrefix}-mr-w`,
        utility: 'water',
        previousValue: params.waterPrev,
        currentValue: params.waterPrev + params.waterM3,
        consumption: params.waterM3,
        unit: 'm³',
        readAt: params.readAt,
        evidenceCode: params.waterEvidenceCode,
      },
    },
    {
      id: `${params.idPrefix}-srv`,
      kind: 'service',
      description: 'Phí dịch vụ tòa nhà & vệ sinh',
      quantity: 1,
      unitLabel: 'gói',
      unitPriceVnd: params.serviceVnd,
      amountVnd: params.serviceVnd,
      meterEvidence: null,
    },
  ];
}

export const INVOICE_SAMPLE_ITEMS: readonly InvoiceSampleItem[] = [
  {
    id: 'inv-101',
    invoiceNumber: 'INV-202610-101',
    roomCode: 'P.101',
    contractCode: 'HD-2026-101',
    primaryPayer: 'Trần Minh Khôi',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 8_950_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_950_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-101',
      currentTotalVnd: 8_950_000,
      electricityKwh: 215,
      electricityPrev: 12410,
      electricityEvidenceCode: 'IMG_E_101_2610',
      waterM3: 10,
      waterPrev: 418,
      waterEvidenceCode: 'IMG_W_101_2610',
      readAt: '31/10/2026 17:20',
      serviceVnd: 477_500,
    }),
    payments: [
      {
        id: 'pay-101-1',
        channel: 'bank_manual',
        amountVnd: 8_950_000,
        allocatedVnd: 8_950_000,
        excessVnd: 0,
        receivedAt: '02/11/2026 09:15',
        reason: 'Thu đủ hóa đơn kỳ T10/2026 qua chuyển khoản',
        externalReference: 'VCB_88291',
        evidenceCode: 'CK_101_88291',
        actorName: 'Quản trị viên',
      },
    ],
  },
  {
    id: 'inv-102',
    invoiceNumber: 'INV-202610-102',
    roomCode: 'P.102',
    contractCode: 'HD-2026-102',
    primaryPayer: 'Lê Ngọc Mai',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 7_420_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_420_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-102',
      currentTotalVnd: 7_420_000,
      electricityKwh: 148,
      electricityPrev: 8092,
      electricityEvidenceCode: 'IMG_E_102_2610',
      waterM3: 8,
      waterPrev: 304,
      waterEvidenceCode: 'IMG_W_102_2610',
      readAt: '31/10/2026 17:28',
      serviceVnd: 326_000,
    }),
    payments: [
      {
        id: 'pay-102-1',
        channel: 'bank_manual',
        amountVnd: 7_420_000,
        allocatedVnd: 7_420_000,
        excessVnd: 0,
        receivedAt: '30/10/2026 09:30',
        reason: 'Chuyển khoản đủ kỳ T10/2026',
        externalReference: 'CK_102_88105',
        evidenceCode: 'CK_102_88105',
        actorName: 'Quản trị viên',
      },
    ],
  },
  {
    id: 'inv-204',
    invoiceNumber: 'INV-202610-204',
    roomCode: 'P.204',
    contractCode: 'HD-2026-204',
    primaryPayer: 'Nguyễn Gia Bảo',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 4_850_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 2_000_000,
    outstandingVnd: 2_850_000,
    dueOn: '12/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'partially_paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-204',
      currentTotalVnd: 4_850_000,
      electricityKwh: 192,
      electricityPrev: 9840,
      electricityEvidenceCode: 'IMG_E_204_2610',
      waterM3: 8,
      waterPrev: 266,
      waterEvidenceCode: 'IMG_W_204_2610',
      readAt: '31/10/2026 17:35',
      serviceVnd: 202_000,
    }),
    payments: [
      {
        id: 'pay-204-1',
        channel: 'cash',
        amountVnd: 2_000_000,
        allocatedVnd: 2_000_000,
        excessVnd: 0,
        receivedAt: '30/10/2026 10:05',
        reason: 'Cư dân đóng trước một phần bằng tiền mặt',
        evidenceCode: 'PT_204_00142',
        actorName: 'Quản lý vận hành',
      },
    ],
  },
  {
    id: 'inv-208',
    invoiceNumber: 'INV-202610-208',
    roomCode: 'P.208',
    contractCode: 'HD-2026-208',
    primaryPayer: 'Phạm Thu Hà',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 2_487_500,
    priorDebtDisplayVnd: 0,
    paidVnd: 0,
    outstandingVnd: 2_487_500,
    dueOn: '12/11/2026',
    overdueDays: 0,
    version: 1,
    status: 'issued',
    lines: buildDefaultLines({
      idPrefix: 'inv-208',
      currentTotalVnd: 2_487_500,
      electricityKwh: 65,
      electricityPrev: 4055,
      electricityEvidenceCode: 'IMG_E_208_2610',
      waterM3: 5,
      waterPrev: 123,
      waterEvidenceCode: 'IMG_W_208_2610',
      readAt: '31/10/2026 17:40',
      serviceVnd: 150_000,
    }),
    payments: [],
  },
  {
    id: 'inv-302',
    invoiceNumber: 'INV-202610-302',
    roomCode: 'P.302',
    contractCode: 'HD-2026-302',
    primaryPayer: 'Đặng Quốc Huy',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 5_420_000,
    priorDebtDisplayVnd: 1_200_000,
    paidVnd: 0,
    outstandingVnd: 5_420_000,
    dueOn: '05/11/2026',
    overdueDays: 6,
    version: 1,
    status: 'overdue',
    lines: buildDefaultLines({
      idPrefix: 'inv-302',
      currentTotalVnd: 5_420_000,
      electricityKwh: 250,
      electricityPrev: 15110,
      electricityEvidenceCode: 'IMG_E_302_2610',
      waterM3: 9,
      waterPrev: 356,
      waterEvidenceCode: 'IMG_W_302_2610',
      readAt: '31/10/2026 17:48',
      serviceVnd: 247_000,
    }),
    payments: [],
  },
  {
    id: 'inv-103',
    invoiceNumber: 'INV-202610-103',
    roomCode: 'P.103',
    contractCode: 'HD-2026-103',
    primaryPayer: 'Hoàng Văn Long',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 8_250_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_250_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-103',
      currentTotalVnd: 8_250_000,
      electricityKwh: 180,
      electricityPrev: 9100,
      electricityEvidenceCode: 'IMG_E_103_2610',
      waterM3: 8,
      waterPrev: 212,
      waterEvidenceCode: 'IMG_W_103_2610',
      readAt: '31/10/2026 17:25',
      serviceVnd: 300_000,
    }),
    payments: [
      {
        id: 'pay-103-1',
        channel: 'bank_manual',
        amountVnd: 8_250_000,
        allocatedVnd: 8_250_000,
        excessVnd: 0,
        receivedAt: '29/10/2026 15:10',
        reason: 'Chuyển khoản đủ kỳ T10/2026',
        externalReference: 'CK_103_88077',
        evidenceCode: 'CK_103_88077',
        actorName: 'Quản lý vận hành',
      },
    ],
  },
  {
    id: 'inv-105',
    invoiceNumber: 'INV-202610-105',
    roomCode: 'P.105',
    contractCode: 'HD-2026-105',
    primaryPayer: 'Bùi Thị Thanh',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 7_890_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_890_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-105',
      currentTotalVnd: 7_890_000,
      electricityKwh: 160,
      electricityPrev: 6420,
      electricityEvidenceCode: 'IMG_E_105_2610',
      waterM3: 7,
      waterPrev: 189,
      waterEvidenceCode: 'IMG_W_105_2610',
      readAt: '31/10/2026 17:30',
      serviceVnd: 276_000,
    }),
    payments: [
      {
        id: 'pay-105-1',
        channel: 'cash',
        amountVnd: 7_890_000,
        allocatedVnd: 7_890_000,
        excessVnd: 0,
        receivedAt: '28/10/2026 14:00',
        reason: 'Thu tiền mặt đủ hóa đơn kỳ T10/2026',
        evidenceCode: 'PT_105_00138',
        actorName: 'Quản lý vận hành',
      },
    ],
  },
  {
    id: 'inv-106',
    invoiceNumber: 'INV-202610-106',
    roomCode: 'P.106',
    contractCode: 'HD-2026-106',
    primaryPayer: 'Võ Minh Tuấn',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 9_120_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 9_120_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-106',
      currentTotalVnd: 9_120_000,
      electricityKwh: 220,
      electricityPrev: 11210,
      electricityEvidenceCode: 'IMG_E_106_2610',
      waterM3: 9,
      waterPrev: 320,
      waterEvidenceCode: 'IMG_W_106_2610',
      readAt: '31/10/2026 17:32',
      serviceVnd: 352_000,
    }),
    payments: [
      {
        id: 'pay-106-1',
        channel: 'bank_manual',
        amountVnd: 9_120_000,
        allocatedVnd: 9_120_000,
        excessVnd: 0,
        receivedAt: '28/10/2026 11:20',
        reason: 'Chuyển khoản đủ kỳ T10/2026',
        externalReference: 'CK_106_87990',
        evidenceCode: 'CK_106_87990',
        actorName: 'Quản trị viên',
      },
    ],
  },
  {
    id: 'inv-201',
    invoiceNumber: 'INV-202610-201',
    roomCode: 'P.201',
    contractCode: 'HD-2026-201',
    primaryPayer: 'Đỗ Thảo Nhi',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 8_640_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_640_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-201',
      currentTotalVnd: 8_640_000,
      electricityKwh: 200,
      electricityPrev: 7450,
      electricityEvidenceCode: 'IMG_E_201_2610',
      waterM3: 8,
      waterPrev: 260,
      waterEvidenceCode: 'IMG_W_201_2610',
      readAt: '31/10/2026 17:33',
      serviceVnd: 264_000,
    }),
    payments: [],
  },
  {
    id: 'inv-202',
    invoiceNumber: 'INV-202610-202',
    roomCode: 'P.202',
    contractCode: 'HD-2026-202',
    primaryPayer: 'Phan Đức Anh',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 7_950_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_950_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-202',
      currentTotalVnd: 7_950_000,
      electricityKwh: 170,
      electricityPrev: 5900,
      electricityEvidenceCode: 'IMG_E_202_2610',
      waterM3: 7,
      waterPrev: 198,
      waterEvidenceCode: 'IMG_W_202_2610',
      readAt: '31/10/2026 17:34',
      serviceVnd: 201_000,
    }),
    payments: [],
  },
  {
    id: 'inv-203',
    invoiceNumber: 'INV-202610-203',
    roomCode: 'P.203',
    contractCode: 'HD-2026-203',
    primaryPayer: 'Tạ Hải Yến',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 8_310_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_310_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-203',
      currentTotalVnd: 8_310_000,
      electricityKwh: 186,
      electricityPrev: 8650,
      electricityEvidenceCode: 'IMG_E_203_2610',
      waterM3: 8,
      waterPrev: 245,
      waterEvidenceCode: 'IMG_W_203_2610',
      readAt: '31/10/2026 17:35',
      serviceVnd: 283_000,
    }),
    payments: [],
  },
  {
    id: 'inv-205',
    invoiceNumber: 'INV-202610-205',
    roomCode: 'P.205',
    contractCode: 'HD-2026-205',
    primaryPayer: 'Lương Quang Vinh',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 8_780_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_780_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-205',
      currentTotalVnd: 8_780_000,
      electricityKwh: 208,
      electricityPrev: 9320,
      electricityEvidenceCode: 'IMG_E_205_2610',
      waterM3: 8,
      waterPrev: 277,
      waterEvidenceCode: 'IMG_W_205_2610',
      readAt: '31/10/2026 17:37',
      serviceVnd: 276_000,
    }),
    payments: [],
  },
  {
    id: 'inv-206',
    invoiceNumber: 'INV-202610-206',
    roomCode: 'P.206',
    contractCode: 'HD-2026-206',
    primaryPayer: 'Trịnh Bảo Trâm',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 7_680_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 7_680_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-206',
      currentTotalVnd: 7_680_000,
      electricityKwh: 158,
      electricityPrev: 6810,
      electricityEvidenceCode: 'IMG_E_206_2610',
      waterM3: 7,
      waterPrev: 215,
      waterEvidenceCode: 'IMG_W_206_2610',
      readAt: '31/10/2026 17:38',
      serviceVnd: 273_000,
    }),
    payments: [],
  },
  {
    id: 'inv-301',
    invoiceNumber: 'INV-202610-301',
    roomCode: 'P.301',
    contractCode: 'HD-2026-301',
    primaryPayer: 'Ngô Minh Triết',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 9_040_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 9_040_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-301',
      currentTotalVnd: 9_040_000,
      electricityKwh: 218,
      electricityPrev: 11840,
      electricityEvidenceCode: 'IMG_E_301_2610',
      waterM3: 9,
      waterPrev: 310,
      waterEvidenceCode: 'IMG_W_301_2610',
      readAt: '31/10/2026 17:45',
      serviceVnd: 279_000,
    }),
    payments: [],
  },
  {
    id: 'inv-303',
    invoiceNumber: 'INV-202610-303',
    roomCode: 'P.303',
    contractCode: 'HD-2026-303',
    primaryPayer: 'Dương Khánh Linh',
    billingPeriodId: 'bp-2026-10',
    periodLabel: 'T10/2026',
    issuedAt: '01/11/2026 08:30',
    currentTotalVnd: 8_190_000,
    priorDebtDisplayVnd: 0,
    paidVnd: 8_190_000,
    outstandingVnd: 0,
    dueOn: '05/11/2026',
    overdueDays: 0,
    version: 2,
    status: 'paid',
    lines: buildDefaultLines({
      idPrefix: 'inv-303',
      currentTotalVnd: 8_190_000,
      electricityKwh: 184,
      electricityPrev: 9520,
      electricityEvidenceCode: 'IMG_E_303_2610',
      waterM3: 8,
      waterPrev: 254,
      waterEvidenceCode: 'IMG_W_303_2610',
      readAt: '31/10/2026 17:50',
      serviceVnd: 270_000,
    }),
    payments: [],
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
    sourceInvoiceNumber: 'INV-202610-101',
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
    sourceInvoiceNumber: 'INV-202610-204',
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
    sourceInvoiceNumber: 'INV-202610-102',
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
    sourceInvoiceNumber: 'INV-202610-103',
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
    sourceInvoiceNumber: 'INV-202610-105',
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
    sourceInvoiceNumber: 'INV-202610-106',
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

export const TARIFF_PLAN_SAMPLE_ITEMS: readonly TariffPlanSampleItem[] = [
  {
    id: 'tp-elec-2026',
    utility: 'electricity',
    name: 'Biểu giá điện sinh hoạt cố định 2026',
    pricingMethod: 'fixed',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    version: 1,
    usedOnIssuedInvoice: true,
  },
  {
    id: 'tp-water-2026',
    utility: 'water',
    name: 'Biểu giá nước sạch cố định 2026',
    pricingMethod: 'fixed',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    version: 1,
    usedOnIssuedInvoice: true,
  },
  {
    id: 'tp-elec-2027',
    utility: 'electricity',
    name: 'Biểu giá điện bậc thang dự kiến 2027',
    pricingMethod: 'tiered',
    validFrom: '2027-01-01',
    validTo: null,
    version: 1,
    usedOnIssuedInvoice: false,
  },
];

export const TARIFF_TIER_SAMPLE_ITEMS: readonly TariffTierSampleItem[] = [
  {
    id: 'tt-elec-2026-1',
    tariffPlanId: 'tp-elec-2026',
    position: 1,
    fromQuantity: 0,
    toQuantity: null,
    unitPriceVnd: SAMPLE_TARIFFS.electricityVndPerKwh,
  },
  {
    id: 'tt-water-2026-1',
    tariffPlanId: 'tp-water-2026',
    position: 1,
    fromQuantity: 0,
    toQuantity: null,
    unitPriceVnd: SAMPLE_TARIFFS.waterVndPerM3,
  },
  {
    id: 'tt-elec-2027-1',
    tariffPlanId: 'tp-elec-2027',
    position: 1,
    fromQuantity: 0,
    toQuantity: 100,
    unitPriceVnd: 3_200,
  },
  {
    id: 'tt-elec-2027-2',
    tariffPlanId: 'tp-elec-2027',
    position: 2,
    fromQuantity: 100,
    toQuantity: 200,
    unitPriceVnd: 3_600,
  },
  {
    id: 'tt-elec-2027-3',
    tariffPlanId: 'tp-elec-2027',
    position: 3,
    fromQuantity: 200,
    toQuantity: null,
    unitPriceVnd: 4_100,
  },
];

export const SERVICE_SAMPLE_ITEMS: readonly ServiceSampleItem[] = [
  {
    id: 'svc-cleaning',
    code: 'SVC_CLEANING',
    name: 'Vệ sinh hành lang & thu gom rác',
    billingBasis: 'per_room',
    active: true,
    referencedByContract: true,
  },
  {
    id: 'svc-common-filter',
    code: 'SVC_COMMON',
    name: 'Chiếu sáng chung & lọc nước tổng',
    billingBasis: 'per_resident',
    active: true,
    referencedByContract: true,
  },
  {
    id: 'svc-parking-moto',
    code: 'SVC_PARKING_MOTO',
    name: 'Giữ xe máy tầng trệt',
    billingBasis: 'per_vehicle',
    active: true,
    referencedByContract: true,
  },
  {
    id: 'svc-laundry',
    code: 'SVC_LAUNDRY',
    name: 'Máy giặt dùng chung (tạm ngưng)',
    billingBasis: 'per_resident',
    active: false,
    referencedByContract: false,
  },
];

export const SERVICE_RATE_SAMPLE_ITEMS: readonly ServiceRateSampleItem[] = [
  {
    id: 'sr-cleaning-2026',
    serviceId: 'svc-cleaning',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    amountVnd: 150_000,
    usedOnIssuedInvoice: true,
  },
  {
    id: 'sr-cleaning-2027',
    serviceId: 'svc-cleaning',
    validFrom: '2027-01-01',
    validTo: null,
    amountVnd: 170_000,
    usedOnIssuedInvoice: false,
  },
  {
    id: 'sr-common-2026',
    serviceId: 'svc-common-filter',
    validFrom: '2026-01-01',
    validTo: null,
    amountVnd: 60_000,
    usedOnIssuedInvoice: true,
  },
  {
    id: 'sr-moto-2026',
    serviceId: 'svc-parking-moto',
    validFrom: '2026-01-01',
    validTo: null,
    amountVnd: 120_000,
    usedOnIssuedInvoice: true,
  },
  {
    id: 'sr-laundry-2026',
    serviceId: 'svc-laundry',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    amountVnd: 80_000,
    usedOnIssuedInvoice: false,
  },
];

export const INITIAL_PROPERTY_SETTINGS: PropertySettingsSampleItem = {
  id: 1,
  name: FACILITY_SUMMARY.name,
  address: '128 Nguyễn Trãi, Phường Thượng Đình, Quận Thanh Xuân, Hà Nội',
  timezone: 'Asia/Ho_Chi_Minh',
  billingCloseDay: 1,
  dueDays: 5,
  updatedAt: '01/11/2026 09:00',
};

export type NoticeImportance = 'normal' | 'emergency';
export type NoticeAudience = 'all_residents' | 'selected_residents' | 'floor' | 'rooms';
export type NoticeStatus = 'draft' | 'published' | 'withdrawn';

export interface NoticeResidentDirectoryItem {
  id: string;
  roomCode: string;
  fullName: string;
  floor?: number | null | undefined;
  floorName: string;
}

export interface NoticeAttachmentItem {
  id: string;
  evidenceCode: string;
  fileName: string;
  previewUrl?: string | undefined;
  byteSize?: number | undefined;
}

export interface NoticeRecipientReadItem {
  residentId: string;
  roomCode: string;
  residentName: string;
  readAt: string | null;
}

export interface NoticeRevisionItem {
  version: number;
  title: string;
  body: string;
  importance: NoticeImportance;
  audience: NoticeAudience;
  actorName: string;
  occurredAt: string;
  changeNote: string;
}

export interface NoticeSampleItem {
  id: string;
  title: string;
  body: string;
  importance: NoticeImportance;
  audience: NoticeAudience;
  targetFilter?: string | null | undefined;
  status: NoticeStatus;
  version: number;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  visibleFrom?: string | null | undefined;
  expiresAt?: string | null | undefined;
  visibleFromLabel?: string | null | undefined;
  expiresAtLabel?: string | null | undefined;
  withdrawnAt: string | null;
  withdrawnBy?: string | undefined;
  withdrawalReason?: string | undefined;
  recipientIds: string[];
  recipients: NoticeRecipientReadItem[];
  attachments: NoticeAttachmentItem[];
  revisions: NoticeRevisionItem[];
}

export const INITIAL_FLOORS: readonly FloorSampleItem[] = [
  {
    id: 'floor-1',
    name: 'Tầng 1',
    sortOrder: 1,
    roomCount: 8,
  },
  {
    id: 'floor-2',
    name: 'Tầng 2',
    sortOrder: 2,
    roomCount: 9,
  },
  {
    id: 'floor-3',
    name: 'Tầng 3',
    sortOrder: 3,
    roomCount: 8,
  },
  {
    id: 'floor-4',
    name: 'Tầng 4 (mới xây)',
    sortOrder: 4,
    roomCount: 0,
  },
];

export const SAMPLE_RESIDENT_DIRECTORY: readonly NoticeResidentDirectoryItem[] = [
  { id: 'res-101', roomCode: 'P.101', fullName: 'Trần Minh Khôi', floorName: 'Tầng 1' },
  { id: 'res-102', roomCode: 'P.102', fullName: 'Lê Ngọc Mai', floorName: 'Tầng 1' },
  { id: 'res-105', roomCode: 'P.105', fullName: 'Bùi Thị Thanh', floorName: 'Tầng 1' },
  { id: 'res-106', roomCode: 'P.106', fullName: 'Võ Minh Tuấn', floorName: 'Tầng 1' },
  { id: 'res-204', roomCode: 'P.204', fullName: 'Nguyễn Gia Bảo', floorName: 'Tầng 2' },
  { id: 'res-208', roomCode: 'P.208', fullName: 'Phạm Thu Hà', floorName: 'Tầng 2' },
  { id: 'res-301', roomCode: 'P.301', fullName: 'Ngô Minh Triết', floorName: 'Tầng 3' },
  { id: 'res-302', roomCode: 'P.302', fullName: 'Đặng Quốc Huy', floorName: 'Tầng 3' },
  { id: 'res-303', roomCode: 'P.303', fullName: 'Dương Khánh Linh', floorName: 'Tầng 3' },
  { id: 'res-304', roomCode: 'P.304', fullName: 'Lê Hải Nam', floorName: 'Tầng 3' },
  { id: 'res-305', roomCode: 'P.305', fullName: 'Nguyễn Minh Anh', floorName: 'Tầng 3' },
  { id: 'res-306', roomCode: 'P.306', fullName: 'Trần Hoàng Phúc', floorName: 'Tầng 3' },
];

export const NOTICE_SAMPLE_ITEMS: readonly NoticeSampleItem[] = [
  {
    id: 'ntc-001',
    title: 'Tạm ngưng cấp nước khẩn cấp để thay van tổng trục đứng tầng 2–3',
    body: 'Ban quản lý xin thông báo tạm ngưng cấp nước sinh hoạt toàn tòa nhà từ 08:30 đến 11:00 ngày 24/11/2026 để thay thế van khóa tổng bị rò rỉ tại hộp kỹ thuật tầng 2.\n\nCư dân vui lòng chủ động tích trữ nước sử dụng trước 08:00 và kiểm tra khóa các vòi nước trong phòng trước khi ra ngoài. Nếu có sự cố phát sinh, liên hệ trực tiếp quản lý tòa nhà qua mục Sự cố & sửa chữa.',
    importance: 'emergency',
    audience: 'all_residents',
    status: 'published',
    version: 2,
    authorName: 'Quản trị viên',
    createdAt: '23/11/2026 17:15',
    updatedAt: '23/11/2026 19:05',
    publishedAt: '23/11/2026 17:20',
    withdrawnAt: null,
    recipientIds: SAMPLE_RESIDENT_DIRECTORY.map((r) => r.id),
    recipients: [
      { residentId: 'res-101', roomCode: 'P.101', residentName: 'Trần Minh Khôi', readAt: '23/11/2026 17:24' },
      { residentId: 'res-102', roomCode: 'P.102', residentName: 'Lê Ngọc Mai', readAt: '23/11/2026 17:31' },
      { residentId: 'res-105', roomCode: 'P.105', residentName: 'Bùi Thị Thanh', readAt: '23/11/2026 18:02' },
      { residentId: 'res-106', roomCode: 'P.106', residentName: 'Võ Minh Tuấn', readAt: '23/11/2026 18:15' },
      { residentId: 'res-204', roomCode: 'P.204', residentName: 'Nguyễn Gia Bảo', readAt: '23/11/2026 17:28' },
      { residentId: 'res-208', roomCode: 'P.208', residentName: 'Phạm Thu Hà', readAt: '23/11/2026 19:12' },
      { residentId: 'res-301', roomCode: 'P.301', residentName: 'Ngô Minh Triết', readAt: '23/11/2026 19:20' },
      { residentId: 'res-302', roomCode: 'P.302', residentName: 'Đặng Quốc Huy', readAt: '23/11/2026 20:05' },
      { residentId: 'res-303', roomCode: 'P.303', residentName: 'Dương Khánh Linh', readAt: '23/11/2026 20:44' },
      { residentId: 'res-304', roomCode: 'P.304', residentName: 'Lê Hải Nam', readAt: '24/11/2026 07:10' },
      { residentId: 'res-305', roomCode: 'P.305', residentName: 'Nguyễn Minh Anh', readAt: null },
      { residentId: 'res-306', roomCode: 'P.306', residentName: 'Trần Hoàng Phúc', readAt: null },
    ],
    attachments: [
      {
        id: 'att-ntc-001',
        evidenceCode: 'TB_LICH_CAT_NUOC_2411',
        fileName: 'lich-thay-van-nuoc-24112026.pdf',
        byteSize: 284_600,
      },
    ],
    revisions: [
      {
        version: 2,
        title: 'Tạm ngưng cấp nước khẩn cấp để thay van tổng trục đứng tầng 2–3',
        body: 'Ban quản lý xin thông báo tạm ngưng cấp nước sinh hoạt toàn tòa nhà từ 08:30 đến 11:00 ngày 24/11/2026 để thay thế van khóa tổng bị rò rỉ tại hộp kỹ thuật tầng 2.\n\nCư dân vui lòng chủ động tích trữ nước sử dụng trước 08:00 và kiểm tra khóa các vòi nước trong phòng trước khi ra ngoài. Nếu có sự cố phát sinh, liên hệ trực tiếp quản lý tòa nhà qua mục Sự cố & sửa chữa.',
        importance: 'emergency',
        audience: 'all_residents',
        actorName: 'Quản trị viên',
        occurredAt: '23/11/2026 19:05',
        changeNote: 'Điều chỉnh khung giờ dự kiến cấp nước lại từ 10:30 sang 11:00 theo thợ kỹ thuật.',
      },
      {
        version: 1,
        title: 'Tạm ngưng cấp nước khẩn cấp để thay van tổng trục đứng tầng 2–3',
        body: 'Ban quản lý xin thông báo tạm ngưng cấp nước sinh hoạt toàn tòa nhà từ 08:30 đến 10:30 ngày 24/11/2026 để thay thế van khóa tổng bị rò rỉ tại hộp kỹ thuật tầng 2.',
        importance: 'emergency',
        audience: 'all_residents',
        actorName: 'Quản trị viên',
        occurredAt: '23/11/2026 17:20',
        changeNote: 'Phát hành thông báo lần đầu.',
      },
    ],
  },
  {
    id: 'ntc-002',
    title: 'Lịch chốt chỉ số điện nước và phát hành hóa đơn kỳ T11/2026',
    body: 'Từ 17:00 ngày 30/11/2026, quản lý tòa nhà sẽ tiến hành chụp ảnh và ghi chỉ số công tơ điện, nước cho tất cả các phòng để chốt kỳ T11/2026.\n\nHóa đơn PDF sẽ được phát hành vào sáng 01/12/2026 với hạn thanh toán đến hết ngày 05/12/2026. Cư dân có thể kiểm tra trực tiếp ảnh chụp đồng hồ và bảng kê chi tiết ngay trên Cổng cư dân.',
    importance: 'normal',
    audience: 'all_residents',
    status: 'published',
    version: 1,
    authorName: 'Quản lý vận hành',
    createdAt: '20/11/2026 09:00',
    updatedAt: '20/11/2026 09:10',
    publishedAt: '20/11/2026 09:10',
    withdrawnAt: null,
    recipientIds: SAMPLE_RESIDENT_DIRECTORY.map((r) => r.id),
    recipients: [
      { residentId: 'res-101', roomCode: 'P.101', residentName: 'Trần Minh Khôi', readAt: '20/11/2026 09:40' },
      { residentId: 'res-102', roomCode: 'P.102', residentName: 'Lê Ngọc Mai', readAt: '20/11/2026 10:12' },
      { residentId: 'res-105', roomCode: 'P.105', residentName: 'Bùi Thị Thanh', readAt: '20/11/2026 11:05' },
      { residentId: 'res-106', roomCode: 'P.106', residentName: 'Võ Minh Tuấn', readAt: '20/11/2026 13:20' },
      { residentId: 'res-204', roomCode: 'P.204', residentName: 'Nguyễn Gia Bảo', readAt: '20/11/2026 19:15' },
      { residentId: 'res-208', roomCode: 'P.208', residentName: 'Phạm Thu Hà', readAt: '21/11/2026 08:03' },
      { residentId: 'res-301', roomCode: 'P.301', residentName: 'Ngô Minh Triết', readAt: '21/11/2026 08:45' },
      { residentId: 'res-302', roomCode: 'P.302', residentName: 'Đặng Quốc Huy', readAt: '21/11/2026 12:30' },
      { residentId: 'res-303', roomCode: 'P.303', residentName: 'Dương Khánh Linh', readAt: null },
      { residentId: 'res-304', roomCode: 'P.304', residentName: 'Lê Hải Nam', readAt: null },
      { residentId: 'res-305', roomCode: 'P.305', residentName: 'Nguyễn Minh Anh', readAt: null },
      { residentId: 'res-306', roomCode: 'P.306', residentName: 'Trần Hoàng Phúc', readAt: null },
    ],
    attachments: [],
    revisions: [
      {
        version: 1,
        title: 'Lịch chốt chỉ số điện nước và phát hành hóa đơn kỳ T11/2026',
        body: 'Từ 17:00 ngày 30/11/2026, quản lý tòa nhà sẽ tiến hành chụp ảnh và ghi chỉ số công tơ điện, nước cho tất cả các phòng để chốt kỳ T11/2026.\n\nHóa đơn PDF sẽ được phát hành vào sáng 01/12/2026 với hạn thanh toán đến hết ngày 05/12/2026. Cư dân có thể kiểm tra trực tiếp ảnh chụp đồng hồ và bảng kê chi tiết ngay trên Cổng cư dân.',
        importance: 'normal',
        audience: 'all_residents',
        actorName: 'Quản lý vận hành',
        occurredAt: '20/11/2026 09:10',
        changeNote: 'Phát hành thông báo lần đầu.',
      },
    ],
  },
  {
    id: 'ntc-003',
    title: 'Bảo trì hệ thống đèn cảm biến hành lang khu vực cuối tầng 3',
    body: 'Kính gửi các phòng P.304, P.305, P.306.\n\nChiều thứ Năm (26/11/2026) từ 14:00 đến 15:30, kỹ thuật viên sẽ thay mới 03 bộ đèn cảm biến khu vực hành lang cuối tầng 3. Trong thời gian thi công có thể phát sinh tiếng khoan nhẹ, mong quý cư dân thông cảm.',
    importance: 'normal',
    audience: 'selected_residents',
    status: 'published',
    version: 1,
    authorName: 'Quản lý vận hành',
    createdAt: '22/11/2026 14:30',
    updatedAt: '22/11/2026 14:35',
    publishedAt: '22/11/2026 14:35',
    withdrawnAt: null,
    recipientIds: ['res-304', 'res-305', 'res-306'],
    recipients: [
      { residentId: 'res-304', roomCode: 'P.304', residentName: 'Lê Hải Nam', readAt: '22/11/2026 15:10' },
      { residentId: 'res-305', roomCode: 'P.305', residentName: 'Nguyễn Minh Anh', readAt: '22/11/2026 16:40' },
      { residentId: 'res-306', roomCode: 'P.306', residentName: 'Trần Hoàng Phúc', readAt: null },
    ],
    attachments: [],
    revisions: [
      {
        version: 1,
        title: 'Bảo trì hệ thống đèn cảm biến hành lang khu vực cuối tầng 3',
        body: 'Kính gửi các phòng P.304, P.305, P.306.\n\nChiều thứ Năm (26/11/2026) từ 14:00 đến 15:30, kỹ thuật viên sẽ thay mới 03 bộ đèn cảm biến khu vực hành lang cuối tầng 3. Trong thời gian thi công có thể phát sinh tiếng khoan nhẹ, mong quý cư dân thông cảm.',
        importance: 'normal',
        audience: 'selected_residents',
        actorName: 'Quản lý vận hành',
        occurredAt: '22/11/2026 14:35',
        changeNote: 'Phát hành thông báo cho 3 cư dân tầng 3.',
      },
    ],
  },
  {
    id: 'ntc-004',
    title: 'Lịch tổng vệ sinh khu vực để xe tầng trệt cuối tháng 11',
    body: 'Dự kiến sáng Chủ nhật 29/11/2026 (07:30 – 09:30), ban quản lý tổ chức xịt rửa nền khu vực nhà xe tầng trệt. Đề nghị cư dân tạm thời sắp xếp xe gọn sang dãy B theo hướng dẫn trong sáng cùng ngày.',
    importance: 'normal',
    audience: 'all_residents',
    status: 'draft',
    version: 1,
    authorName: 'Quản lý vận hành',
    createdAt: '24/11/2026 08:20',
    updatedAt: '24/11/2026 08:20',
    publishedAt: null,
    withdrawnAt: null,
    recipientIds: SAMPLE_RESIDENT_DIRECTORY.map((r) => r.id),
    recipients: SAMPLE_RESIDENT_DIRECTORY.map((r) => ({
      residentId: r.id,
      roomCode: r.roomCode,
      residentName: r.fullName,
      readAt: null,
    })),
    attachments: [],
    revisions: [],
  },
  {
    id: 'ntc-005',
    title: 'Kiểm tra áp suất đường ống và đồng hồ nước khu vực tầng 1',
    body: 'Đề nghị các phòng P.101 và P.102 phối hợp mở cửa kiểm tra áp suất nhánh cấp nước trong khung giờ 16:00 – 16:45 ngày 25/11/2026.',
    importance: 'emergency',
    audience: 'selected_residents',
    status: 'draft',
    version: 1,
    authorName: 'Quản trị viên',
    createdAt: '24/11/2026 09:10',
    updatedAt: '24/11/2026 09:10',
    publishedAt: null,
    withdrawnAt: null,
    recipientIds: ['res-101', 'res-102'],
    recipients: [
      { residentId: 'res-101', roomCode: 'P.101', residentName: 'Trần Minh Khôi', readAt: null },
      { residentId: 'res-102', roomCode: 'P.102', residentName: 'Lê Ngọc Mai', readAt: null },
    ],
    attachments: [],
    revisions: [],
  },
  {
    id: 'ntc-006',
    title: 'Cập nhật hướng dẫn sử dụng khu vực máy giặt và sân phơi tầng thượng',
    body: 'Để đảm bảo mỹ quan và vệ sinh chung, cư dân vui lòng không để đồ quá 24 giờ sau khi giặt xong và tắt công tắc nguồn máy giặt khi kết thúc chu trình.\n\nChi tiết nội quy sử dụng sân phơi được đính kèm bên dưới.',
    importance: 'normal',
    audience: 'all_residents',
    status: 'published',
    version: 1,
    authorName: 'Quản trị viên',
    createdAt: '12/11/2026 10:00',
    updatedAt: '12/11/2026 10:15',
    publishedAt: '12/11/2026 10:15',
    withdrawnAt: null,
    recipientIds: SAMPLE_RESIDENT_DIRECTORY.map((r) => r.id),
    recipients: SAMPLE_RESIDENT_DIRECTORY.map((r, idx) => ({
      residentId: r.id,
      roomCode: r.roomCode,
      residentName: r.fullName,
      readAt: idx < 11 ? `12/11/2026 ${String(10 + Math.floor(idx / 2)).padStart(2, '0')}:${String(20 + idx * 3).padStart(2, '0')}` : null,
    })),
    attachments: [
      {
        id: 'att-ntc-006',
        evidenceCode: 'TB_NOI_QUY_SAN_PHOI',
        fileName: 'noi-quy-may-giat-san-phoi.pdf',
        byteSize: 412_300,
      },
    ],
    revisions: [
      {
        version: 1,
        title: 'Cập nhật hướng dẫn sử dụng khu vực máy giặt và sân phơi tầng thượng',
        body: 'Để đảm bảo mỹ quan và vệ sinh chung, cư dân vui lòng không để đồ quá 24 giờ sau khi giặt xong và tắt công tắc nguồn máy giặt khi kết thúc chu trình.\n\nChi tiết nội quy sử dụng sân phơi được đính kèm bên dưới.',
        importance: 'normal',
        audience: 'all_residents',
        actorName: 'Quản trị viên',
        occurredAt: '12/11/2026 10:15',
        changeNote: 'Phát hành thông báo lần đầu.',
      },
    ],
  },
  {
    id: 'ntc-007',
    title: 'Thử nghiệm đóng cổng chính sau 23:00 các ngày trong tuần',
    body: 'Từ ngày 10/11/2026, cổng chính sẽ khóa cơ sau 23:00; cư dân về muộn vui lòng liên hệ trực ban mở cửa.',
    importance: 'normal',
    audience: 'all_residents',
    status: 'withdrawn',
    version: 1,
    authorName: 'Quản lý vận hành',
    createdAt: '08/11/2026 16:00',
    updatedAt: '09/11/2026 09:30',
    publishedAt: '08/11/2026 16:05',
    withdrawnAt: '09/11/2026 09:30',
    withdrawnBy: 'Quản trị viên',
    withdrawalReason: 'Giữ nguyên cơ chế mở cổng bằng khóa từ 24/7 theo phản hồi của cư dân đi làm ca đêm.',
    recipientIds: SAMPLE_RESIDENT_DIRECTORY.map((r) => r.id),
    recipients: SAMPLE_RESIDENT_DIRECTORY.map((r, idx) => ({
      residentId: r.id,
      roomCode: r.roomCode,
      residentName: r.fullName,
      readAt: idx < 7 ? '08/11/2026 18:10' : null,
    })),
    attachments: [],
    revisions: [
      {
        version: 1,
        title: 'Thử nghiệm đóng cổng chính sau 23:00 các ngày trong tuần',
        body: 'Từ ngày 10/11/2026, cổng chính sẽ khóa cơ sau 23:00; cư dân về muộn vui lòng liên hệ trực ban mở cửa.',
        importance: 'normal',
        audience: 'all_residents',
        actorName: 'Quản lý vận hành',
        occurredAt: '08/11/2026 16:05',
        changeNote: 'Phát hành thông báo lần đầu.',
      },
    ],
  },
];

export type TicketStatus =
  | 'new'
  | 'assigned'
  | 'in_progress'
  | 'awaiting_acceptance'
  | 'reopened'
  | 'completed';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export type TicketCategory =
  | 'Điện'
  | 'Nước'
  | 'Điều hòa'
  | 'Nội thất'
  | 'Khóa & cửa'
  | 'Khác';

export type TicketCostAllocation = 'none' | 'expense' | 'surcharge';

export interface StaffAssigneeSampleItem {
  id: string;
  name: string;
  role: 'admin' | 'manager';
  roleLabel: string;
}

export interface TicketAttachmentItem {
  id: string;
  evidenceCode: string;
  fileName: string;
  previewUrl?: string | undefined;
  byteSize?: number | undefined;
}

export interface TicketWorkLogItem {
  id: string;
  actorName: string;
  action: string;
  note: string;
  createdAt: string;
}

export interface TicketSampleItem {
  id: string;
  ticketNumber: string;
  roomCode: string;
  residentId: string;
  residentName: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  version: number;
  assigneeId: string | null;
  assigneeName: string | null;
  externalContractorNote?: string | undefined;
  costVnd: number;
  costAllocation: TicketCostAllocation;
  expenseRecordedToLedger?: boolean | undefined;
  rating: number | null;
  acceptanceNote: string | null;
  attachments: TicketAttachmentItem[];
  workLogs: TicketWorkLogItem[];
  createdAt: string;
  updatedAt: string;
}

export const TICKET_CATEGORIES: readonly TicketCategory[] = [
  'Điện',
  'Nước',
  'Điều hòa',
  'Nội thất',
  'Khóa & cửa',
  'Khác',
];

export const SAMPLE_STAFF_ASSIGNEES: readonly StaffAssigneeSampleItem[] = [
  { id: 'staff-admin-1', name: 'Quản trị viên', role: 'admin', roleLabel: 'Chủ cơ sở' },
  { id: 'staff-mgr-1', name: 'Quản lý vận hành', role: 'manager', roleLabel: 'Quản lý' },
  { id: 'staff-mgr-2', name: 'Nguyễn Văn Hùng', role: 'manager', roleLabel: 'Quản lý ca tối' },
];

export const TICKET_SAMPLE_ITEMS: readonly TicketSampleItem[] = [
  {
    id: 'tkt-001',
    ticketNumber: 'TK-261101',
    roomCode: 'P.204',
    residentId: 'res-204',
    residentName: 'Nguyễn Gia Bảo',
    title: 'Rò rỉ nước dưới chậu rửa lavabo nhà vệ sinh',
    description:
      'Ống xả dưới chậu rửa bị rò nước liên tục khi xả, nước đọng ra sàn nhà vệ sinh từ tối qua.',
    category: 'Nước',
    priority: 'urgent',
    status: 'new',
    version: 1,
    assigneeId: null,
    assigneeName: null,
    costVnd: 0,
    costAllocation: 'none',
    rating: null,
    acceptanceNote: null,
    attachments: [
      {
        id: 'att-tkt-001',
        evidenceCode: 'SC_P204_LAVABO_01',
        fileName: 'ro-ri-lavabo-p204.jpg',
        byteSize: 428_000,
      },
    ],
    workLogs: [
      {
        id: 'wl-001-1',
        actorName: 'Nguyễn Gia Bảo',
        action: 'created',
        note: 'Cư dân gửi yêu cầu báo hỏng kèm ảnh chụp vị trí rò rỉ.',
        createdAt: '24/11/2026 07:45',
      },
    ],
    createdAt: '24/11/2026 07:45',
    updatedAt: '24/11/2026 07:45',
  },
  {
    id: 'tkt-002',
    ticketNumber: 'TK-261102',
    roomCode: 'P.301',
    residentId: 'res-301',
    residentName: 'Ngô Minh Triết',
    title: 'Điều hòa chảy nước xuống tường và kém mát',
    description:
      'Máy lạnh bật 24 độ nhưng khoảng 30 phút là nhỏ nước thành giọt dọc tường đầu giường.',
    category: 'Điều hòa',
    priority: 'high',
    status: 'reopened',
    version: 4,
    assigneeId: 'staff-mgr-1',
    assigneeName: 'Quản lý vận hành',
    externalContractorNote: 'Thợ điện lạnh Minh Phát (0908 441 220)',
    costVnd: 250_000,
    costAllocation: 'expense',
    expenseRecordedToLedger: true,
    rating: null,
    acceptanceNote: 'Vẫn còn nhỏ giọt nhẹ sau khi bật liên tục hơn 2 tiếng buổi tối.',
    attachments: [
      {
        id: 'att-tkt-002',
        evidenceCode: 'SC_P301_AC_02',
        fileName: 'dieu-hoa-chay-nuoc-p301.jpg',
        byteSize: 512_400,
      },
    ],
    workLogs: [
      {
        id: 'wl-002-1',
        actorName: 'Ngô Minh Triết',
        action: 'created',
        note: 'Cư dân gửi yêu cầu báo hỏng điều hòa.',
        createdAt: '22/11/2026 19:20',
      },
      {
        id: 'wl-002-2',
        actorName: 'Quản lý vận hành',
        action: 'in_progress',
        note: 'Gọi thợ điện lạnh Minh Phát vệ sinh dàn lạnh và thông ống thoát nước.',
        createdAt: '23/11/2026 09:30',
      },
      {
        id: 'wl-002-3',
        actorName: 'Quản lý vận hành',
        action: 'awaiting_acceptance',
        note: 'Đã vệ sinh và chạy thử 20 phút ổn định, chuyển cư dân nghiệm thu.',
        createdAt: '23/11/2026 11:15',
      },
      {
        id: 'wl-002-4',
        actorName: 'Ngô Minh Triết',
        action: 'reopened',
        note: 'Vẫn còn nhỏ giọt nhẹ sau khi bật liên tục hơn 2 tiếng buổi tối.',
        createdAt: '23/11/2026 22:10',
      },
    ],
    createdAt: '22/11/2026 19:20',
    updatedAt: '23/11/2026 22:10',
  },
  {
    id: 'tkt-003',
    ticketNumber: 'TK-261103',
    roomCode: 'P.105',
    residentId: 'res-105',
    residentName: 'Bùi Thị Thanh',
    title: 'Aptomat bếp từ tự nhảy khi bật đồng thời bình nóng lạnh',
    description:
      'Khoảng 3 ngày nay cứ bật bếp từ mức cao cùng lúc với bình nước nóng là CB tổng phòng tự ngắt.',
    category: 'Điện',
    priority: 'urgent',
    status: 'in_progress',
    version: 3,
    assigneeId: 'staff-mgr-1',
    assigneeName: 'Quản lý vận hành',
    externalContractorNote: 'Thợ điện dân dụng Anh Tuấn',
    costVnd: 180_000,
    costAllocation: 'expense',
    expenseRecordedToLedger: true,
    rating: null,
    acceptanceNote: null,
    attachments: [],
    workLogs: [
      {
        id: 'wl-003-1',
        actorName: 'Bùi Thị Thanh',
        action: 'created',
        note: 'Cư dân báo sự cố nhảy CB phòng P.105.',
        createdAt: '23/11/2026 18:10',
      },
      {
        id: 'wl-003-2',
        actorName: 'Quản trị viên',
        action: 'assigned',
        note: 'Phân công Quản lý vận hành kiểm tra tải và đầu nối tủ điện phòng.',
        createdAt: '23/11/2026 18:25',
      },
      {
        id: 'wl-003-3',
        actorName: 'Quản lý vận hành',
        action: 'in_progress',
        note: 'Đang thay CB 32A mới và siết lại cos dây nguồn bếp.',
        createdAt: '24/11/2026 08:30',
      },
    ],
    createdAt: '23/11/2026 18:10',
    updatedAt: '24/11/2026 08:30',
  },
  {
    id: 'tkt-004',
    ticketNumber: 'TK-261104',
    roomCode: 'P.102',
    residentId: 'res-102',
    residentName: 'Lê Ngọc Mai',
    title: 'Bản lề cánh tủ quần áo bị bung ốc',
    description:
      'Cánh tủ bên phải bị xệ xuống, đóng không khít do bung 2 vít bản lề phía trên.',
    category: 'Nội thất',
    priority: 'normal',
    status: 'assigned',
    version: 2,
    assigneeId: 'staff-mgr-2',
    assigneeName: 'Nguyễn Văn Hùng',
    costVnd: 0,
    costAllocation: 'none',
    rating: null,
    acceptanceNote: null,
    attachments: [],
    workLogs: [
      {
        id: 'wl-004-1',
        actorName: 'Lê Ngọc Mai',
        action: 'created',
        note: 'Cư dân gửi yêu cầu sửa bản lề tủ.',
        createdAt: '23/11/2026 14:05',
      },
      {
        id: 'wl-004-2',
        actorName: 'Quản trị viên',
        action: 'assigned',
        note: 'Phân công Nguyễn Văn Hùng mang bộ bản lề giảm chấn lên xử lý trong chiều nay.',
        createdAt: '24/11/2026 08:00',
      },
    ],
    createdAt: '23/11/2026 14:05',
    updatedAt: '24/11/2026 08:00',
  },
  {
    id: 'tkt-005',
    ticketNumber: 'TK-261105',
    roomCode: 'P.304',
    residentId: 'res-304',
    residentName: 'Lê Hải Nam',
    title: 'Thay khóa tay gạt cửa phòng bị gãy chốt do làm rơi chìa kẹt',
    description:
      'Khóa cửa phòng bị kẹt cứng chốt trong sau khi cư dân vặn mạnh khi chìa bị cong.',
    category: 'Khóa & cửa',
    priority: 'high',
    status: 'awaiting_acceptance',
    version: 3,
    assigneeId: 'staff-mgr-1',
    assigneeName: 'Quản lý vận hành',
    externalContractorNote: 'Thợ khóa Hoàng Long',
    costVnd: 320_000,
    costAllocation: 'surcharge',
    rating: null,
    acceptanceNote: null,
    attachments: [
      {
        id: 'att-tkt-005',
        evidenceCode: 'SC_P304_KHOA_01',
        fileName: 'bien-nhan-thay-khoa-p304.jpg',
        byteSize: 310_200,
      },
    ],
    workLogs: [
      {
        id: 'wl-005-1',
        actorName: 'Lê Hải Nam',
        action: 'created',
        note: 'Cư dân báo hỏng khóa cửa phòng.',
        createdAt: '22/11/2026 11:20',
      },
      {
        id: 'wl-005-2',
        actorName: 'Quản lý vận hành',
        action: 'in_progress',
        note: 'Đã thay ổ khóa tay gạt mới và bàn giao 2 chìa cho cư dân; hai bên thống nhất phụ thu 320.000 đ vào kỳ hóa đơn tiếp theo.',
        createdAt: '22/11/2026 15:10',
      },
      {
        id: 'wl-005-3',
        actorName: 'Quản lý vận hành',
        action: 'awaiting_acceptance',
        note: 'Chuyển trạng thái chờ cư dân nghiệm thu trên Cổng cư dân.',
        createdAt: '22/11/2026 15:15',
      },
    ],
    createdAt: '22/11/2026 11:20',
    updatedAt: '22/11/2026 15:15',
  },
  {
    id: 'tkt-006',
    ticketNumber: 'TK-261106',
    roomCode: 'P.208',
    residentId: 'res-208',
    residentName: 'Phạm Thu Hà',
    title: 'Đèn LED trần khu bếp nhấp nháy',
    description: 'Bóng đèn tuýp LED khu bếp bị nhấp nháy liên tục khi bật công tắc.',
    category: 'Điện',
    priority: 'low',
    status: 'awaiting_acceptance',
    version: 3,
    assigneeId: 'staff-mgr-2',
    assigneeName: 'Nguyễn Văn Hùng',
    costVnd: 85_000,
    costAllocation: 'expense',
    expenseRecordedToLedger: true,
    rating: null,
    acceptanceNote: null,
    attachments: [],
    workLogs: [
      {
        id: 'wl-006-1',
        actorName: 'Phạm Thu Hà',
        action: 'created',
        note: 'Cư dân báo đèn bếp nhấp nháy.',
        createdAt: '21/11/2026 20:00',
      },
      {
        id: 'wl-006-2',
        actorName: 'Nguyễn Văn Hùng',
        action: 'awaiting_acceptance',
        note: 'Đã thay bóng tuýp LED 18W mới, ánh sáng ổn định.',
        createdAt: '22/11/2026 10:20',
      },
    ],
    createdAt: '21/11/2026 20:00',
    updatedAt: '22/11/2026 10:20',
  },
  {
    id: 'tkt-007',
    ticketNumber: 'TK-261107',
    roomCode: 'P.101',
    residentId: 'res-101',
    residentName: 'Trần Minh Khôi',
    title: 'Thay vòi xịt vệ sinh bị rò nước ở đầu ren',
    description: 'Dây cấp vòi xịt bị rỉ nước tại khớp nối với van T.',
    category: 'Nước',
    priority: 'normal',
    status: 'completed',
    version: 4,
    assigneeId: 'staff-mgr-1',
    assigneeName: 'Quản lý vận hành',
    costVnd: 140_000,
    costAllocation: 'expense',
    expenseRecordedToLedger: true,
    rating: 5,
    acceptanceNote: 'Xử lý rất nhanh trong buổi sáng, không còn rò nước.',
    attachments: [],
    workLogs: [
      {
        id: 'wl-007-1',
        actorName: 'Trần Minh Khôi',
        action: 'created',
        note: 'Cư dân gửi yêu cầu thay vòi xịt.',
        createdAt: '19/11/2026 08:15',
      },
      {
        id: 'wl-007-2',
        actorName: 'Quản lý vận hành',
        action: 'awaiting_acceptance',
        note: 'Đã thay trọn bộ dây và đầu vòi xịt inox 304.',
        createdAt: '19/11/2026 10:40',
      },
      {
        id: 'wl-007-3',
        actorName: 'Trần Minh Khôi',
        action: 'completed',
        note: 'Cư dân nghiệm thu hoàn tất (5/5 sao): Xử lý rất nhanh trong buổi sáng, không còn rò nước.',
        createdAt: '19/11/2026 12:05',
      },
    ],
    createdAt: '19/11/2026 08:15',
    updatedAt: '19/11/2026 12:05',
  },
  {
    id: 'tkt-008',
    ticketNumber: 'TK-261108',
    roomCode: 'P.305',
    residentId: 'res-305',
    residentName: 'Nguyễn Minh Anh',
    title: 'Cửa ban công kéo nặng, kẹt ray trượt',
    description: 'Ray trượt cửa lùa ban công bị lệch bánh xe nên kéo rất nặng.',
    category: 'Khóa & cửa',
    priority: 'normal',
    status: 'completed',
    version: 4,
    assigneeId: 'staff-admin-1',
    assigneeName: 'Quản trị viên',
    costVnd: 150_000,
    costAllocation: 'expense',
    expenseRecordedToLedger: true,
    rating: 4,
    acceptanceNote: 'Cửa kéo nhẹ hơn hẳn, cảm ơn quản lý.',
    attachments: [],
    workLogs: [
      {
        id: 'wl-008-1',
        actorName: 'Nguyễn Minh Anh',
        action: 'created',
        note: 'Cư dân báo kẹt ray cửa ban công.',
        createdAt: '16/11/2026 17:30',
      },
      {
        id: 'wl-008-2',
        actorName: 'Quản trị viên',
        action: 'awaiting_acceptance',
        note: 'Đã vệ sinh ray trượt và thay 2 bánh xe chịu lực.',
        createdAt: '17/11/2026 14:20',
      },
      {
        id: 'wl-008-3',
        actorName: 'Nguyễn Minh Anh',
        action: 'completed',
        note: 'Cư dân nghiệm thu hoàn tất (4/5 sao): Cửa kéo nhẹ hơn hẳn, cảm ơn quản lý.',
        createdAt: '17/11/2026 19:00',
      },
    ],
    createdAt: '16/11/2026 17:30',
    updatedAt: '17/11/2026 19:00',
  },
];
