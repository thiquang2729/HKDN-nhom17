export type UtilityKind = 'electricity' | 'water';
export type ReadingPurpose = 'period_close' | 'move_out';
export type PaymentChannel = 'cash' | 'bank_manual' | 'bank_apipay';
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
  fileId?: string | null | undefined;
  evidenceCode: string;
  fileName: string;
  previewUrl?: string | undefined;
  mimeType?: string | null | undefined;
  mediaKind?: string | null | undefined;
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
  etag?: string | undefined;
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

export const TICKET_CATEGORIES: readonly TicketCategory[] = [
  'Điện',
  'Nước',
  'Điều hòa',
  'Nội thất',
  'Khóa & cửa',
  'Khác',
];
