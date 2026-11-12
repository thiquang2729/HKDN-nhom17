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
  status: 'paid' | 'partially_paid' | 'issued' | 'overdue';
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
