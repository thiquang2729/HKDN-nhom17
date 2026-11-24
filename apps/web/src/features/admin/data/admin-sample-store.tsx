import * as React from 'react';
import {
  BILLING_RECONCILIATION_SERIES,
  CASH_LEDGER_SAMPLE_ITEMS,
  FACILITY_SUMMARY,
  INITIAL_FLOORS,
  INITIAL_PROPERTY_SETTINGS,
  INVOICE_SAMPLE_ITEMS,
  MANUAL_READING_SAMPLE_ITEMS,
  NOTICE_SAMPLE_ITEMS,
  SAMPLE_BILLING_PERIODS,
  SAMPLE_RESIDENT_DIRECTORY,
  SAMPLE_ROOM_CONTRACTS,
  SAMPLE_STAFF_ASSIGNEES,
  SAMPLE_TARIFFS,
  SERVICE_RATE_SAMPLE_ITEMS,
  SERVICE_SAMPLE_ITEMS,
  TARIFF_PLAN_SAMPLE_ITEMS,
  TARIFF_TIER_SAMPLE_ITEMS,
  TICKET_SAMPLE_ITEMS,
  UTILITY_SERIES_DATA,
  type BillingPeriodSampleItem,
  type BillingReconciliationPoint,
  type CashLedgerSampleItem,
  type FloorSampleItem,
  type InvoiceLineItem,
  type InvoiceSampleItem,
  type ManualPaymentRecord,
  type ManualReadingSampleItem,
  type NoticeAttachmentItem,
  type NoticeAudience,
  type NoticeImportance,
  type NoticeRecipientReadItem,
  type NoticeRevisionItem,
  type NoticeSampleItem,
  type PaymentChannel,
  type PricingMethod,
  type PropertySettingsSampleItem,
  type ReadingPurpose,
  type RoomContractSampleItem,
  type ServiceBillingBasis,
  type ServiceRateSampleItem,
  type ServiceSampleItem,
  type TariffPlanSampleItem,
  type TariffTierSampleItem,
  type TicketAttachmentItem,
  type TicketCategory,
  type TicketCostAllocation,
  type TicketPriority,
  type TicketSampleItem,
  type TicketWorkLogItem,
  type UtilityKind,
  type UtilitySeriesPoint,
} from '@/features/admin/data/sample-portal-data';
import {
  formatDateTimeInputToDisplay,
  getCurrentDateTimeLocalValue,
} from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

export type ActionResult<T = void> =
  | ([T] extends [void] ? { ok: true } : { ok: true; data: T })
  | { ok: false; error: string };

export interface RecordManualReadingInput {
  roomCode: string;
  utility: UtilityKind;
  purpose: ReadingPurpose;
  billingPeriodId?: string | undefined;
  contractCode?: string | undefined;
  previousReadingId?: string | undefined;
  previousValue: number;
  currentValue: number;
  readAt: string;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  actorName: string;
}

export interface CorrectManualReadingInput {
  previousValue: number;
  currentValue: number;
  readAt: string;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  auditNote: string;
  actorName: string;
}

export interface PreflightEligibleRoom {
  contract: RoomContractSampleItem;
  electricityReading: ManualReadingSampleItem;
  waterReading: ManualReadingSampleItem;
  rentVnd: number;
  electricityVnd: number;
  waterVnd: number;
  serviceVnd: number;
  estimatedTotalVnd: number;
}

export interface PreflightPendingRoom {
  contract: RoomContractSampleItem;
  missingUtilities: UtilityKind[];
}

export interface InvoiceBatchPreflight {
  period: BillingPeriodSampleItem;
  alreadyBilledRooms: RoomContractSampleItem[];
  eligibleRooms: PreflightEligibleRoom[];
  pendingRooms: PreflightPendingRoom[];
}

export interface IssueInvoiceBatchInput {
  billingPeriodId: string;
  roomCodes: string[];
  allowPartial: boolean;
}

export interface IssueInvoiceBatchResult {
  periodLabel: string;
  issuedInvoices: InvoiceSampleItem[];
  pendingRooms: PreflightPendingRoom[];
}

export interface RecordManualPaymentInput {
  invoiceId: string;
  expectedVersion: number;
  channel: PaymentChannel;
  amountVnd: number;
  receivedAt: string;
  reason: string;
  externalReference?: string | undefined;
  evidenceCode: string;
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  actorName: string;
}

export interface ResolveExcessInput {
  invoiceId: string;
  paymentId: string;
  resolutionNote: string;
  actorName: string;
}

export interface RecordCashEntryInput {
  direction: 'income' | 'expense';
  category: string;
  amountVnd: number;
  occurredAt: string;
  note: string;
  evidenceCode?: string | undefined;
  evidenceFileName?: string | undefined;
  evidencePreviewUrl?: string | undefined;
  actorName: string;
}

export interface CreateTariffPlanInput {
  utility: UtilityKind;
  name: string;
  pricingMethod: PricingMethod;
  validFrom: string;
  validTo: string | null;
  fixedUnitPriceVnd?: number | undefined;
}

export interface UpdateTariffPlanInput {
  name: string;
  validFrom: string;
  validTo: string | null;
}

export interface TariffTierMutationInput {
  tariffPlanId: string;
  position: number;
  fromQuantity: number;
  toQuantity: number | null;
  unitPriceVnd: number;
}

export interface CreateServiceInput {
  code: string;
  name: string;
  billingBasis: ServiceBillingBasis;
  active: boolean;
  initialRateVnd?: number | undefined;
  initialValidFrom?: string | undefined;
  initialValidTo?: string | null | undefined;
}

export interface UpdateServiceInput {
  code: string;
  name: string;
  billingBasis: ServiceBillingBasis;
  active: boolean;
}

export interface ServiceRateMutationInput {
  serviceId: string;
  validFrom: string;
  validTo: string | null;
  amountVnd: number;
}

export interface UpdatePropertySettingsInput {
  name: string;
  address: string;
  timezone: string;
  billingCloseDay: number;
  dueDays: number;
}

export interface FloorMutationInput {
  name: string;
  sortOrder: number;
}

export interface CreateNoticeInput {
  title: string;
  body: string;
  importance: NoticeImportance;
  audience: NoticeAudience;
  residentIds: string[];
  attachments: NoticeAttachmentItem[];
  publishImmediately: boolean;
  actorName: string;
}

export interface ReviseNoticeInput {
  title: string;
  body: string;
  importance: NoticeImportance;
  audience: NoticeAudience;
  residentIds: string[];
  attachments: NoticeAttachmentItem[];
  changeNote?: string | undefined;
  actorName: string;
}

export interface WithdrawNoticeInput {
  reason: string;
  actorName: string;
}

export type OperatorTicketStatus = 'new' | 'assigned' | 'in_progress' | 'awaiting_acceptance';

export interface CreateTicketInput {
  roomCode: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  assigneeId: string | null;
  attachments: TicketAttachmentItem[];
  actorName: string;
}

export interface UpdateTicketInput {
  expectedVersion: number;
  status?: OperatorTicketStatus | undefined;
  assigneeId?: string | null | undefined;
  externalContractorNote?: string | undefined;
  costVnd?: number | undefined;
  costAllocation?: TicketCostAllocation | undefined;
  workLogNote?: string | undefined;
  actorName: string;
}

export interface AddTicketWorkLogInput {
  note: string;
  actorName: string;
}

interface AdminSampleStoreValue {
  propertySettings: PropertySettingsSampleItem;
  floors: readonly FloorSampleItem[];
  readings: readonly ManualReadingSampleItem[];
  invoices: readonly InvoiceSampleItem[];
  cashLedger: readonly CashLedgerSampleItem[];
  notices: readonly NoticeSampleItem[];
  tickets: readonly TicketSampleItem[];
  tariffPlans: readonly TariffPlanSampleItem[];
  tariffTiers: readonly TariffTierSampleItem[];
  services: readonly ServiceSampleItem[];
  serviceRates: readonly ServiceRateSampleItem[];
  reconciliationSeries: readonly BillingReconciliationPoint[];
  utilitySeries: readonly UtilitySeriesPoint[];
  totalOutstandingVnd: number;
  getLatestReadingSuggestion: (
    roomCode: string,
    utility: UtilityKind,
    excludeId?: string | undefined,
  ) => { previousValue: number; previousReadingId?: string | undefined };
  recordManualReading: (input: RecordManualReadingInput) => ActionResult<ManualReadingSampleItem>;
  correctUnusedManualReading: (
    id: string,
    input: CorrectManualReadingInput,
  ) => ActionResult<ManualReadingSampleItem>;
  getPreflightSummary: (billingPeriodId: string) => InvoiceBatchPreflight;
  issueInvoiceBatch: (input: IssueInvoiceBatchInput) => ActionResult<IssueInvoiceBatchResult>;
  recordManualPayment: (input: RecordManualPaymentInput) => ActionResult<InvoiceSampleItem>;
  resolvePaymentExcess: (input: ResolveExcessInput) => ActionResult<InvoiceSampleItem>;
  recordCashEntry: (input: RecordCashEntryInput) => ActionResult<CashLedgerSampleItem>;
  createTariffPlan: (input: CreateTariffPlanInput) => ActionResult<TariffPlanSampleItem>;
  updateTariffPlan: (id: string, input: UpdateTariffPlanInput) => ActionResult<TariffPlanSampleItem>;
  deleteTariffPlan: (id: string) => ActionResult;
  createTariffTier: (input: TariffTierMutationInput) => ActionResult<TariffTierSampleItem>;
  updateTariffTier: (
    id: string,
    input: Omit<TariffTierMutationInput, 'tariffPlanId'>,
  ) => ActionResult<TariffTierSampleItem>;
  deleteTariffTier: (id: string) => ActionResult;
  createService: (input: CreateServiceInput) => ActionResult<ServiceSampleItem>;
  updateService: (id: string, input: UpdateServiceInput) => ActionResult<ServiceSampleItem>;
  deleteService: (id: string) => ActionResult;
  createServiceRate: (input: ServiceRateMutationInput) => ActionResult<ServiceRateSampleItem>;
  updateServiceRate: (
    id: string,
    input: Omit<ServiceRateMutationInput, 'serviceId'>,
  ) => ActionResult<ServiceRateSampleItem>;
  deleteServiceRate: (id: string) => ActionResult;
  updatePropertySettings: (
    input: UpdatePropertySettingsInput,
  ) => ActionResult<PropertySettingsSampleItem>;
  createFloor: (input: FloorMutationInput) => ActionResult<FloorSampleItem>;
  updateFloor: (id: string, input: FloorMutationInput) => ActionResult<FloorSampleItem>;
  deleteFloor: (id: string) => ActionResult;
  createNotice: (input: CreateNoticeInput) => ActionResult<NoticeSampleItem>;
  reviseNotice: (id: string, input: ReviseNoticeInput) => ActionResult<NoticeSampleItem>;
  publishNotice: (id: string, actorName: string) => ActionResult<NoticeSampleItem>;
  withdrawNotice: (id: string, input: WithdrawNoticeInput) => ActionResult<NoticeSampleItem>;
  deleteDraftNotice: (id: string) => ActionResult;
  createTicket: (input: CreateTicketInput) => ActionResult<TicketSampleItem>;
  updateTicket: (id: string, input: UpdateTicketInput) => ActionResult<TicketSampleItem>;
  addTicketWorkLog: (id: string, input: AddTicketWorkLogInput) => ActionResult<TicketSampleItem>;
}

const BASELINE_T10_BILLED_VND = INVOICE_SAMPLE_ITEMS.filter(
  (item) => item.billingPeriodId === 'bp-2026-10',
).reduce((sum, item) => sum + item.currentTotalVnd, 0);

const BASELINE_T10_PAID_VND = INVOICE_SAMPLE_ITEMS.filter(
  (item) => item.billingPeriodId === 'bp-2026-10',
).reduce((sum, item) => sum + item.paidVnd, 0);

const BASELINE_T10_ELEC_KWH = MANUAL_READING_SAMPLE_ITEMS.filter(
  (item) => item.billingPeriodId === 'bp-2026-10' && item.utility === 'electricity',
).reduce((sum, item) => sum + item.consumption, 0);

const BASELINE_T10_WATER_M3 = MANUAL_READING_SAMPLE_ITEMS.filter(
  (item) => item.billingPeriodId === 'bp-2026-10' && item.utility === 'water',
).reduce((sum, item) => sum + item.consumption, 0);

const AdminSampleStoreContext = React.createContext<AdminSampleStoreValue | null>(null);

export function getActorDisplayName(role: AdminPortalRole): string {
  return role === 'admin' ? 'Quản trị viên' : 'Quản lý vận hành';
}

function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isDateRangesOverlap(
  aFrom: string,
  aTo: string | null,
  bFrom: string,
  bTo: string | null,
): boolean {
  const aEnd = aTo ?? '9999-12-31';
  const bEnd = bTo ?? '9999-12-31';
  return aFrom <= bEnd && bFrom <= aEnd;
}

function isHalfOpenRangesOverlap(
  aFrom: number,
  aTo: number | null,
  bFrom: number,
  bTo: number | null,
): boolean {
  const aEnd = aTo ?? Number.POSITIVE_INFINITY;
  const bEnd = bTo ?? Number.POSITIVE_INFINITY;
  return aFrom < bEnd && bFrom < aEnd;
}

function buildPeriodInvoiceNumber(periodCode: string, roomCode: string): string {
  const [monthPart, yearPart] = periodCode.replace('T', '').split('/');
  const ym = `${yearPart ?? '2026'}${(monthPart ?? '10').padStart(2, '0')}`;
  const digits = roomCode.replace(/[^0-9]/g, '') || roomCode;
  return `INV-${ym}-${digits}`;
}

export function AdminSampleStoreProvider({ children }: { children: React.ReactNode }) {
  const [readings, setReadings] = React.useState<ManualReadingSampleItem[]>(() => [
    ...MANUAL_READING_SAMPLE_ITEMS,
  ]);
  const [invoices, setInvoices] = React.useState<InvoiceSampleItem[]>(() => [
    ...INVOICE_SAMPLE_ITEMS,
  ]);
  const [cashLedger, setCashLedger] = React.useState<CashLedgerSampleItem[]>(() => [
    ...CASH_LEDGER_SAMPLE_ITEMS,
  ]);
  const [notices, setNotices] = React.useState<NoticeSampleItem[]>(() => [
    ...NOTICE_SAMPLE_ITEMS,
  ]);
  const [tickets, setTickets] = React.useState<TicketSampleItem[]>(() => [
    ...TICKET_SAMPLE_ITEMS,
  ]);
  const [propertySettings, setPropertySettings] = React.useState<PropertySettingsSampleItem>(
    () => ({ ...INITIAL_PROPERTY_SETTINGS }),
  );
  const [floors, setFloors] = React.useState<FloorSampleItem[]>(() =>
    [...INITIAL_FLOORS].sort((a, b) => a.sortOrder - b.sortOrder),
  );
  const [tariffPlans, setTariffPlans] = React.useState<TariffPlanSampleItem[]>(() => [
    ...TARIFF_PLAN_SAMPLE_ITEMS,
  ]);
  const [tariffTiers, setTariffTiers] = React.useState<TariffTierSampleItem[]>(() => [
    ...TARIFF_TIER_SAMPLE_ITEMS,
  ]);
  const [services, setServices] = React.useState<ServiceSampleItem[]>(() => [
    ...SERVICE_SAMPLE_ITEMS,
  ]);
  const [serviceRates, setServiceRates] = React.useState<ServiceRateSampleItem[]>(() => [
    ...SERVICE_RATE_SAMPLE_ITEMS,
  ]);

  const getLatestReadingSuggestion = React.useCallback(
    (roomCode: string, utility: UtilityKind, excludeId?: string) => {
      const existing = readings.find(
        (item) =>
          item.roomCode === roomCode && item.utility === utility && item.id !== excludeId,
      );
      if (existing) {
        return { previousValue: existing.currentValue, previousReadingId: existing.id };
      }
      const contract = SAMPLE_ROOM_CONTRACTS.find((c) => c.roomCode === roomCode);
      return {
        previousValue: contract
          ? utility === 'electricity'
            ? contract.initialElectricityIndex
            : contract.initialWaterIndex
          : 0,
        previousReadingId: undefined,
      };
    },
    [readings],
  );

  const recordManualReading = React.useCallback(
    (input: RecordManualReadingInput): ActionResult<ManualReadingSampleItem> => {
      if (!input.roomCode) {
        return { ok: false, error: 'Vui lòng chọn phòng cần ghi chỉ số.' };
      }
      if (input.purpose === 'period_close' && !input.billingPeriodId) {
        return { ok: false, error: 'Chốt kỳ bắt buộc chọn kỳ tính phí.' };
      }
      if (input.purpose === 'move_out' && !input.contractCode) {
        return { ok: false, error: 'Chỉ số trả phòng bắt buộc gắn hợp đồng thuê.' };
      }
      if (
        !Number.isFinite(input.previousValue) ||
        !Number.isFinite(input.currentValue) ||
        input.previousValue < 0 ||
        input.currentValue < 0
      ) {
        return { ok: false, error: 'Chỉ số đồng hồ phải là số không âm hợp lệ.' };
      }
      if (input.currentValue < input.previousValue) {
        return {
          ok: false,
          error: 'Chỉ số mới không được nhỏ hơn chỉ số cũ (không chấp nhận tiêu thụ âm).',
        };
      }
      if (!input.evidenceCode.trim()) {
        return { ok: false, error: 'Bắt buộc tải lên hoặc đính kèm ảnh chụp đồng hồ.' };
      }

      if (input.purpose === 'period_close' && input.billingPeriodId) {
        const duplicate = readings.find(
          (item) =>
            item.roomCode === input.roomCode &&
            item.utility === input.utility &&
            item.purpose === 'period_close' &&
            item.billingPeriodId === input.billingPeriodId,
        );
        if (duplicate) {
          return {
            ok: false,
            error: duplicate.lockedForBilling
              ? `Phòng ${input.roomCode} đã chốt chỉ số ${input.utility === 'electricity' ? 'điện' : 'nước'} kỳ ${duplicate.periodLabel} lên hóa đơn.`
              : `Phòng ${input.roomCode} đã có chỉ số ${input.utility === 'electricity' ? 'điện' : 'nước'} chờ lập hóa đơn ở kỳ ${duplicate.periodLabel}. Vui lòng dùng thao tác Sửa trên dòng đó.`,
          };
        }
      }

      const period = SAMPLE_BILLING_PERIODS.find((p) => p.id === input.billingPeriodId);
      const consumption = roundQuantity(input.currentValue - input.previousValue);
      const newReading: ManualReadingSampleItem = {
        id: `mr-${Date.now()}`,
        roomCode: input.roomCode,
        utility: input.utility,
        purpose: input.purpose,
        billingPeriodId: input.purpose === 'period_close' ? input.billingPeriodId : undefined,
        periodLabel:
          input.purpose === 'period_close'
            ? (period?.code ?? 'T10/2026')
            : `Trả phòng (${input.contractCode})`,
        contractCode: input.purpose === 'move_out' ? input.contractCode : undefined,
        previousReadingId: input.previousReadingId,
        previousValue: roundQuantity(input.previousValue),
        currentValue: roundQuantity(input.currentValue),
        consumption,
        unit: input.utility === 'electricity' ? 'kWh' : 'm³',
        readAt: formatDateTimeInputToDisplay(input.readAt),
        evidenceCode: input.evidenceCode.trim(),
        evidenceFileName: input.evidenceFileName,
        evidencePreviewUrl: input.evidencePreviewUrl,
        lockedForBilling: false,
        actorName: input.actorName,
      };

      setReadings((prev) => [newReading, ...prev]);
      return { ok: true, data: newReading };
    },
    [readings],
  );

  const correctUnusedManualReading = React.useCallback(
    (id: string, input: CorrectManualReadingInput): ActionResult<ManualReadingSampleItem> => {
      const target = readings.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy bản ghi chỉ số cần chỉnh sửa.' };
      }
      if (target.lockedForBilling) {
        return {
          ok: false,
          error: 'Chỉ số đã được dùng để phát hành hóa đơn hoặc quyết toán nên bất biến.',
        };
      }
      if (
        !Number.isFinite(input.previousValue) ||
        !Number.isFinite(input.currentValue) ||
        input.previousValue < 0 ||
        input.currentValue < 0
      ) {
        return { ok: false, error: 'Chỉ số đồng hồ phải là số không âm hợp lệ.' };
      }
      if (input.currentValue < input.previousValue) {
        return {
          ok: false,
          error: 'Chỉ số mới không được nhỏ hơn chỉ số cũ (không chấp nhận tiêu thụ âm).',
        };
      }
      if (!input.evidenceCode.trim()) {
        return { ok: false, error: 'Bắt buộc đính kèm ảnh chụp đồng hồ hợp lệ.' };
      }
      if (input.auditNote.trim().length < 3) {
        return {
          ok: false,
          error: 'Vui lòng nhập lý do chỉnh sửa (tối thiểu 3 ký tự) để lưu vết audit.',
        };
      }

      const updated: ManualReadingSampleItem = {
        ...target,
        previousValue: roundQuantity(input.previousValue),
        currentValue: roundQuantity(input.currentValue),
        consumption: roundQuantity(input.currentValue - input.previousValue),
        readAt: formatDateTimeInputToDisplay(input.readAt),
        evidenceCode: input.evidenceCode.trim(),
        evidenceFileName: input.evidenceFileName ?? target.evidenceFileName,
        evidencePreviewUrl: input.evidencePreviewUrl ?? target.evidencePreviewUrl,
        actorName: input.actorName,
        auditNote: input.auditNote.trim(),
      };

      setReadings((prev) => prev.map((item) => (item.id === id ? updated : item)));
      return { ok: true, data: updated };
    },
    [readings],
  );

  const getPreflightSummary = React.useCallback(
    (billingPeriodId: string): InvoiceBatchPreflight => {
      const fallbackPeriod: BillingPeriodSampleItem = SAMPLE_BILLING_PERIODS[0] ?? {
        id: 'bp-2026-10',
        code: 'T10/2026',
        label: 'Kỳ T10/2026',
        dueOn: '12/11/2026',
      };
      const period =
        SAMPLE_BILLING_PERIODS.find((p) => p.id === billingPeriodId) ?? fallbackPeriod;

      const billedRoomCodes = new Set(
        invoices
          .filter((inv) => inv.billingPeriodId === period.id)
          .map((inv) => inv.roomCode),
      );

      const alreadyBilledRooms: RoomContractSampleItem[] = [];
      const eligibleRooms: PreflightEligibleRoom[] = [];
      const pendingRooms: PreflightPendingRoom[] = [];

      for (const contract of SAMPLE_ROOM_CONTRACTS) {
        if (billedRoomCodes.has(contract.roomCode)) {
          alreadyBilledRooms.push(contract);
          continue;
        }

        const elec = readings.find(
          (r) =>
            r.roomCode === contract.roomCode &&
            r.utility === 'electricity' &&
            r.purpose === 'period_close' &&
            r.billingPeriodId === period.id,
        );
        const water = readings.find(
          (r) =>
            r.roomCode === contract.roomCode &&
            r.utility === 'water' &&
            r.purpose === 'period_close' &&
            r.billingPeriodId === period.id,
        );

        const missingUtilities: UtilityKind[] = [];
        if (!elec) missingUtilities.push('electricity');
        if (!water) missingUtilities.push('water');

        if (missingUtilities.length > 0 || !elec || !water) {
          pendingRooms.push({ contract, missingUtilities });
          continue;
        }

        const electricityVnd = Math.round(
          elec.consumption * SAMPLE_TARIFFS.electricityVndPerKwh,
        );
        const waterVnd = Math.round(water.consumption * SAMPLE_TARIFFS.waterVndPerM3);
        const estimatedTotalVnd =
          contract.rentVnd + electricityVnd + waterVnd + contract.serviceVnd;

        eligibleRooms.push({
          contract,
          electricityReading: elec,
          waterReading: water,
          rentVnd: contract.rentVnd,
          electricityVnd,
          waterVnd,
          serviceVnd: contract.serviceVnd,
          estimatedTotalVnd,
        });
      }

      return {
        period,
        alreadyBilledRooms,
        eligibleRooms,
        pendingRooms,
      };
    },
    [invoices, readings],
  );

  const issueInvoiceBatch = React.useCallback(
    (input: IssueInvoiceBatchInput): ActionResult<IssueInvoiceBatchResult> => {
      const preflight = getPreflightSummary(input.billingPeriodId);
      if (preflight.pendingRooms.length > 0 && !input.allowPartial) {
        return {
          ok: false,
          error:
            'Còn phòng thiếu chỉ số điện/nước trong kỳ này. Hãy bổ sung chỉ số hoặc bật tùy chọn tách phòng thiếu số để phát hành trước các phòng đủ dữ liệu.',
        };
      }

      const selectedEligible = preflight.eligibleRooms.filter((item) =>
        input.roomCodes.includes(item.contract.roomCode),
      );
      if (selectedEligible.length === 0) {
        return {
          ok: false,
          error: 'Vui lòng chọn ít nhất một phòng đủ điều kiện để phát hành hóa đơn.',
        };
      }

      const nowDisplay = formatDateTimeInputToDisplay(new Date().toISOString());
      const readingIdsToLock = new Set<string>();
      const createdInvoices: InvoiceSampleItem[] = selectedEligible.map((entry) => {
        const { contract, electricityReading, waterReading } = entry;
        readingIdsToLock.add(electricityReading.id);
        readingIdsToLock.add(waterReading.id);

        const invoiceId = `inv-${Date.now()}-${contract.roomCode.replace(/[^0-9A-Za-z]/g, '')}`;
        const lines: InvoiceLineItem[] = [
          {
            id: `${invoiceId}-rent`,
            kind: 'rent',
            description: `Tiền thuê phòng ${contract.roomCode}`,
            quantity: 1,
            unitLabel: 'tháng',
            unitPriceVnd: entry.rentVnd,
            amountVnd: entry.rentVnd,
            meterEvidence: null,
          },
          {
            id: `${invoiceId}-elec`,
            kind: 'electricity',
            description: 'Tiền điện tiêu thụ theo chỉ số thủ công',
            quantity: electricityReading.consumption,
            unitLabel: 'kWh',
            unitPriceVnd: SAMPLE_TARIFFS.electricityVndPerKwh,
            amountVnd: entry.electricityVnd,
            meterEvidence: {
              readingId: electricityReading.id,
              utility: 'electricity',
              previousValue: electricityReading.previousValue,
              currentValue: electricityReading.currentValue,
              consumption: electricityReading.consumption,
              unit: 'kWh',
              readAt: electricityReading.readAt,
              evidenceCode: electricityReading.evidenceCode,
              evidencePreviewUrl: electricityReading.evidencePreviewUrl,
            },
          },
          {
            id: `${invoiceId}-water`,
            kind: 'water',
            description: 'Tiền nước tiêu thụ theo chỉ số thủ công',
            quantity: waterReading.consumption,
            unitLabel: 'm³',
            unitPriceVnd: SAMPLE_TARIFFS.waterVndPerM3,
            amountVnd: entry.waterVnd,
            meterEvidence: {
              readingId: waterReading.id,
              utility: 'water',
              previousValue: waterReading.previousValue,
              currentValue: waterReading.currentValue,
              consumption: waterReading.consumption,
              unit: 'm³',
              readAt: waterReading.readAt,
              evidenceCode: waterReading.evidenceCode,
              evidencePreviewUrl: waterReading.evidencePreviewUrl,
            },
          },
          {
            id: `${invoiceId}-srv`,
            kind: 'service',
            description: 'Phí dịch vụ tòa nhà & vệ sinh',
            quantity: 1,
            unitLabel: 'gói',
            unitPriceVnd: entry.serviceVnd,
            amountVnd: entry.serviceVnd,
            meterEvidence: null,
          },
        ];

        return {
          id: invoiceId,
          invoiceNumber: buildPeriodInvoiceNumber(preflight.period.code, contract.roomCode),
          roomCode: contract.roomCode,
          contractCode: contract.contractCode,
          primaryPayer: contract.primaryPayer,
          billingPeriodId: preflight.period.id,
          periodLabel: preflight.period.code,
          issuedAt: nowDisplay,
          currentTotalVnd: entry.estimatedTotalVnd,
          priorDebtDisplayVnd: 0,
          paidVnd: 0,
          outstandingVnd: entry.estimatedTotalVnd,
          dueOn: preflight.period.dueOn,
          overdueDays: 0,
          version: 1,
          status: 'issued',
          lines,
          payments: [],
        };
      });

      setReadings((prev) =>
        prev.map((item) =>
          readingIdsToLock.has(item.id) ? { ...item, lockedForBilling: true } : item,
        ),
      );
      setInvoices((prev) => [...createdInvoices, ...prev]);

      return {
        ok: true,
        data: {
          periodLabel: preflight.period.code,
          issuedInvoices: createdInvoices,
          pendingRooms: preflight.pendingRooms,
        },
      };
    },
    [getPreflightSummary],
  );

  const recordManualPayment = React.useCallback(
    (input: RecordManualPaymentInput): ActionResult<InvoiceSampleItem> => {
      const target = invoices.find((inv) => inv.id === input.invoiceId);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy hóa đơn cần ghi nhận thanh toán.' };
      }
      if (target.version !== input.expectedVersion) {
        return {
          ok: false,
          error:
            'Trạng thái hóa đơn đã thay đổi (lỗi xung đột phiên bản If-Match). Vui lòng tải lại dữ liệu mới nhất trước khi ghi nhận tiền.',
        };
      }
      if (target.outstandingVnd <= 0) {
        return { ok: false, error: 'Hóa đơn này đã thu đủ, không còn số dư cần gạch nợ.' };
      }
      if (!Number.isInteger(input.amountVnd) || input.amountVnd < 1) {
        return { ok: false, error: 'Số tiền thu phải là số nguyên dương (VNĐ).' };
      }
      if (input.reason.trim().length < 3) {
        return { ok: false, error: 'Vui lòng nhập ghi chú/lý do thu tiền (tối thiểu 3 ký tự).' };
      }
      if (!input.evidenceCode.trim()) {
        return { ok: false, error: 'Bắt buộc đính kèm ảnh/chứng từ thu tiền.' };
      }

      const allocatedVnd = Math.min(input.amountVnd, target.outstandingVnd);
      const excessVnd = Math.max(0, input.amountVnd - allocatedVnd);
      const nextPaidVnd = target.paidVnd + allocatedVnd;
      const nextOutstandingVnd = Math.max(0, target.currentTotalVnd - nextPaidVnd);
      const nextStatus: InvoiceSampleItem['status'] =
        nextOutstandingVnd === 0 ? 'paid' : 'partially_paid';
      const receivedAtDisplay = formatDateTimeInputToDisplay(input.receivedAt);

      const newPayment: ManualPaymentRecord = {
        id: `pay-${Date.now()}`,
        channel: input.channel,
        amountVnd: input.amountVnd,
        allocatedVnd,
        excessVnd,
        receivedAt: receivedAtDisplay,
        reason: input.reason.trim(),
        externalReference: input.externalReference?.trim() || undefined,
        evidenceCode: input.evidenceCode.trim(),
        evidenceFileName: input.evidenceFileName,
        evidencePreviewUrl: input.evidencePreviewUrl,
        actorName: input.actorName,
        excessResolved: excessVnd > 0 ? false : undefined,
      };

      const updatedInvoice: InvoiceSampleItem = {
        ...target,
        paidVnd: nextPaidVnd,
        outstandingVnd: nextOutstandingVnd,
        status: nextStatus,
        overdueDays: nextOutstandingVnd === 0 ? 0 : target.overdueDays,
        version: target.version + 1,
        payments: [newPayment, ...target.payments],
      };

      const ledgerEntry: CashLedgerSampleItem = {
        id: `cl-${Date.now()}`,
        occurredAt: receivedAtDisplay,
        direction: 'in',
        category:
          nextOutstandingVnd === 0 ? 'Thu tiền hóa đơn' : 'Thu một phần hóa đơn',
        description: `${nextOutstandingVnd === 0 ? 'Thu đủ' : 'Thu một phần'} hóa đơn ${target.roomCode}`,
        detail: `Kỳ ${target.periodLabel} · ${target.invoiceNumber} · Cư dân: ${target.primaryPayer}${excessVnd > 0 ? ' (có khoản thu thừa chờ xử lý)' : ''}`,
        amountVnd: input.amountVnd,
        actorName: input.actorName,
        channelLabel:
          input.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản thủ công',
        evidenceCode: input.evidenceCode.trim(),
        evidenceFileName: input.evidenceFileName,
        evidencePreviewUrl: input.evidencePreviewUrl,
        sourceInvoiceNumber: target.invoiceNumber,
      };

      setInvoices((prev) =>
        prev.map((inv) => (inv.id === target.id ? updatedInvoice : inv)),
      );
      setCashLedger((prev) => [ledgerEntry, ...prev]);

      return { ok: true, data: updatedInvoice };
    },
    [invoices],
  );

  const resolvePaymentExcess = React.useCallback(
    (input: ResolveExcessInput): ActionResult<InvoiceSampleItem> => {
      const target = invoices.find((inv) => inv.id === input.invoiceId);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy hóa đơn.' };
      }
      if (input.resolutionNote.trim().length < 3) {
        return {
          ok: false,
          error: 'Vui lòng ghi phương án xử lý tiền thừa (tối thiểu 3 ký tự).',
        };
      }
      const updatedInvoice: InvoiceSampleItem = {
        ...target,
        payments: target.payments.map((p) =>
          p.id === input.paymentId
            ? {
                ...p,
                excessResolved: true,
                excessResolutionNote: `${input.resolutionNote.trim()} (${input.actorName})`,
              }
            : p,
        ),
      };
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === target.id ? updatedInvoice : inv)),
      );
      return { ok: true, data: updatedInvoice };
    },
    [invoices],
  );

  const recordCashEntry = React.useCallback(
    (input: RecordCashEntryInput): ActionResult<CashLedgerSampleItem> => {
      if (!Number.isInteger(input.amountVnd) || input.amountVnd < 1) {
        return { ok: false, error: 'Số tiền giao dịch phải là số nguyên dương (VNĐ).' };
      }
      if (input.note.trim().length < 3) {
        return { ok: false, error: 'Diễn giải/lý do giao dịch cần tối thiểu 3 ký tự.' };
      }
      const trimmedCategory = input.category.trim();
      if (!trimmedCategory) {
        return { ok: false, error: 'Vui lòng chọn hoặc nhập danh mục giao dịch.' };
      }

      const newEntry: CashLedgerSampleItem = {
        id: `cl-${Date.now()}`,
        occurredAt: formatDateTimeInputToDisplay(input.occurredAt),
        direction: input.direction === 'income' ? 'in' : 'out',
        category: trimmedCategory,
        description: input.note.trim(),
        detail:
          input.direction === 'income'
            ? 'Thu ngoài hóa đơn · Ghi nhận thủ công (append-only)'
            : 'Chi vận hành tòa nhà · Ghi nhận thủ công (append-only)',
        amountVnd: input.amountVnd,
        actorName: input.actorName,
        channelLabel:
          input.direction === 'income' ? 'Chứng từ thu thủ công' : 'Chứng từ chi thủ công',
        evidenceCode: input.evidenceCode?.trim() || 'CHUA_DINH_KEM',
        evidenceFileName: input.evidenceFileName,
        evidencePreviewUrl: input.evidencePreviewUrl,
      };

      setCashLedger((prev) => [newEntry, ...prev]);
      return { ok: true, data: newEntry };
    },
    [],
  );

  const createTariffPlan = React.useCallback(
    (input: CreateTariffPlanInput): ActionResult<TariffPlanSampleItem> => {
      const trimmedName = input.name.trim();
      if (trimmedName.length < 3) {
        return { ok: false, error: 'Tên biểu giá cần tối thiểu 3 ký tự.' };
      }
      if (!input.validFrom) {
        return { ok: false, error: 'Bắt buộc chọn ngày bắt đầu hiệu lực.' };
      }
      if (input.validTo && input.validTo < input.validFrom) {
        return { ok: false, error: 'Ngày kết thúc hiệu lực không được nhỏ hơn ngày bắt đầu.' };
      }
      const conflict = tariffPlans.find(
        (plan) =>
          plan.utility === input.utility &&
          isDateRangesOverlap(input.validFrom, input.validTo, plan.validFrom, plan.validTo),
      );
      if (conflict) {
        return {
          ok: false,
          error: `Khoảng thời hiệu bị chồng lấn với biểu giá "${conflict.name}" (${conflict.validFrom} – ${conflict.validTo ?? '∞'}).`,
        };
      }

      if (input.pricingMethod === 'fixed') {
        if (
          input.fixedUnitPriceVnd === undefined ||
          !Number.isSafeInteger(input.fixedUnitPriceVnd) ||
          input.fixedUnitPriceVnd < 0
        ) {
          return { ok: false, error: 'Đơn giá cố định phải là số nguyên không âm (VNĐ).' };
        }
      }

      const planId = `tp-${Date.now()}`;
      const newPlan: TariffPlanSampleItem = {
        id: planId,
        utility: input.utility,
        name: trimmedName,
        pricingMethod: input.pricingMethod,
        validFrom: input.validFrom,
        validTo: input.validTo,
        version: 1,
        usedOnIssuedInvoice: false,
      };

      setTariffPlans((prev) => [newPlan, ...prev]);

      if (input.pricingMethod === 'fixed' && input.fixedUnitPriceVnd !== undefined) {
        const fixedTier: TariffTierSampleItem = {
          id: `tt-${Date.now()}`,
          tariffPlanId: planId,
          position: 1,
          fromQuantity: 0,
          toQuantity: null,
          unitPriceVnd: input.fixedUnitPriceVnd,
        };
        setTariffTiers((prev) => [...prev, fixedTier]);
      }

      return { ok: true, data: newPlan };
    },
    [tariffPlans],
  );

  const updateTariffPlan = React.useCallback(
    (id: string, input: UpdateTariffPlanInput): ActionResult<TariffPlanSampleItem> => {
      const target = tariffPlans.find((plan) => plan.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy biểu giá.' };
      }
      if (target.usedOnIssuedInvoice) {
        return {
          ok: false,
          error:
            'Biểu giá đã dùng trên hóa đơn phát hành nên bất biến; vui lòng tạo phiên bản thời hiệu mới.',
        };
      }
      const trimmedName = input.name.trim();
      if (trimmedName.length < 3) {
        return { ok: false, error: 'Tên biểu giá cần tối thiểu 3 ký tự.' };
      }
      if (!input.validFrom) {
        return { ok: false, error: 'Bắt buộc chọn ngày bắt đầu hiệu lực.' };
      }
      if (input.validTo && input.validTo < input.validFrom) {
        return { ok: false, error: 'Ngày kết thúc hiệu lực không được nhỏ hơn ngày bắt đầu.' };
      }
      const conflict = tariffPlans.find(
        (plan) =>
          plan.id !== id &&
          plan.utility === target.utility &&
          isDateRangesOverlap(input.validFrom, input.validTo, plan.validFrom, plan.validTo),
      );
      if (conflict) {
        return {
          ok: false,
          error: `Khoảng thời hiệu bị chồng lấn với biểu giá "${conflict.name}".`,
        };
      }

      const updated: TariffPlanSampleItem = {
        ...target,
        name: trimmedName,
        validFrom: input.validFrom,
        validTo: input.validTo,
        version: target.version + 1,
      };
      setTariffPlans((prev) => prev.map((plan) => (plan.id === id ? updated : plan)));
      return { ok: true, data: updated };
    },
    [tariffPlans],
  );

  const deleteTariffPlan = React.useCallback(
    (id: string): ActionResult => {
      const target = tariffPlans.find((plan) => plan.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy biểu giá cần xóa.' };
      }
      if (target.usedOnIssuedInvoice) {
        return {
          ok: false,
          error: 'Không thể xóa biểu giá đã tham chiếu trên hóa đơn phát hành.',
        };
      }
      setTariffPlans((prev) => prev.filter((plan) => plan.id !== id));
      setTariffTiers((prev) => prev.filter((tier) => tier.tariffPlanId !== id));
      return { ok: true };
    },
    [tariffPlans],
  );

  const createTariffTier = React.useCallback(
    (input: TariffTierMutationInput): ActionResult<TariffTierSampleItem> => {
      const parentPlan = tariffPlans.find((plan) => plan.id === input.tariffPlanId);
      if (!parentPlan) {
        return { ok: false, error: 'Không tìm thấy biểu giá cha.' };
      }
      if (parentPlan.usedOnIssuedInvoice) {
        return {
          ok: false,
          error: 'Không được thêm bậc vào biểu giá đã dùng trên hóa đơn phát hành.',
        };
      }
      const existingTiers = tariffTiers.filter(
        (t) => t.tariffPlanId === input.tariffPlanId,
      );
      if (parentPlan.pricingMethod === 'fixed' && existingTiers.length >= 1) {
        return {
          ok: false,
          error: 'Biểu giá cố định chỉ cho phép đúng 1 bậc [0, ∞).',
        };
      }
      if (
        parentPlan.pricingMethod === 'fixed' &&
        (input.fromQuantity !== 0 || input.toQuantity !== null)
      ) {
        return {
          ok: false,
          error: 'Bậc của biểu giá cố định phải phủ trọn dải [0, ∞).',
        };
      }
      if (!Number.isInteger(input.position) || input.position < 1) {
        return { ok: false, error: 'Thứ tự bậc phải là số nguyên từ 1 trở lên.' };
      }
      if (existingTiers.some((t) => t.position === input.position)) {
        return {
          ok: false,
          error: `Bậc vị trí ${input.position} đã tồn tại trong biểu giá này.`,
        };
      }
      if (!Number.isFinite(input.fromQuantity) || input.fromQuantity < 0) {
        return { ok: false, error: 'Sản lượng bắt đầu phải >= 0.' };
      }
      if (input.toQuantity !== null && input.toQuantity <= input.fromQuantity) {
        return { ok: false, error: 'Sản lượng đến mức phải lớn hơn mức bắt đầu.' };
      }
      if (!Number.isSafeInteger(input.unitPriceVnd) || input.unitPriceVnd < 0) {
        return { ok: false, error: 'Đơn giá bậc phải là số nguyên không âm (VNĐ).' };
      }
      const overlap = existingTiers.find((t) =>
        isHalfOpenRangesOverlap(
          input.fromQuantity,
          input.toQuantity,
          t.fromQuantity,
          t.toQuantity,
        ),
      );
      if (overlap) {
        return {
          ok: false,
          error: `Khoảng [${input.fromQuantity}, ${input.toQuantity ?? '∞'}) bị chồng chéo với Bậc ${overlap.position}.`,
        };
      }

      const newTier: TariffTierSampleItem = {
        id: `tt-${Date.now()}`,
        tariffPlanId: input.tariffPlanId,
        position: input.position,
        fromQuantity: roundQuantity(input.fromQuantity),
        toQuantity: input.toQuantity === null ? null : roundQuantity(input.toQuantity),
        unitPriceVnd: input.unitPriceVnd,
      };
      setTariffTiers((prev) => [...prev, newTier]);
      return { ok: true, data: newTier };
    },
    [tariffPlans, tariffTiers],
  );

  const updateTariffTier = React.useCallback(
    (
      id: string,
      input: Omit<TariffTierMutationInput, 'tariffPlanId'>,
    ): ActionResult<TariffTierSampleItem> => {
      const target = tariffTiers.find((t) => t.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy bậc giá cần sửa.' };
      }
      const parentPlan = tariffPlans.find((plan) => plan.id === target.tariffPlanId);
      if (parentPlan?.usedOnIssuedInvoice) {
        return {
          ok: false,
          error: 'Biểu giá đã dùng trên hóa đơn phát hành, không được sửa bậc giá.',
        };
      }
      const otherTiers = tariffTiers.filter(
        (t) => t.tariffPlanId === target.tariffPlanId && t.id !== id,
      );
      if (
        parentPlan?.pricingMethod === 'fixed' &&
        (input.fromQuantity !== 0 || input.toQuantity !== null)
      ) {
        return {
          ok: false,
          error: 'Biểu giá cố định bắt buộc giữ dải [0, ∞).',
        };
      }
      if (!Number.isInteger(input.position) || input.position < 1) {
        return { ok: false, error: 'Thứ tự bậc phải là số nguyên từ 1 trở lên.' };
      }
      if (otherTiers.some((t) => t.position === input.position)) {
        return { ok: false, error: `Bậc vị trí ${input.position} đã tồn tại.` };
      }
      if (!Number.isFinite(input.fromQuantity) || input.fromQuantity < 0) {
        return { ok: false, error: 'Sản lượng bắt đầu phải >= 0.' };
      }
      if (input.toQuantity !== null && input.toQuantity <= input.fromQuantity) {
        return { ok: false, error: 'Sản lượng đến mức phải lớn hơn mức bắt đầu.' };
      }
      if (!Number.isSafeInteger(input.unitPriceVnd) || input.unitPriceVnd < 0) {
        return { ok: false, error: 'Đơn giá bậc phải là số nguyên không âm (VNĐ).' };
      }
      const overlap = otherTiers.find((t) =>
        isHalfOpenRangesOverlap(
          input.fromQuantity,
          input.toQuantity,
          t.fromQuantity,
          t.toQuantity,
        ),
      );
      if (overlap) {
        return {
          ok: false,
          error: `Khoảng [${input.fromQuantity}, ${input.toQuantity ?? '∞'}) bị chồng chéo với Bậc ${overlap.position}.`,
        };
      }

      const updated: TariffTierSampleItem = {
        ...target,
        position: input.position,
        fromQuantity: roundQuantity(input.fromQuantity),
        toQuantity: input.toQuantity === null ? null : roundQuantity(input.toQuantity),
        unitPriceVnd: input.unitPriceVnd,
      };
      setTariffTiers((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return { ok: true, data: updated };
    },
    [tariffPlans, tariffTiers],
  );

  const deleteTariffTier = React.useCallback(
    (id: string): ActionResult => {
      const target = tariffTiers.find((t) => t.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy bậc giá.' };
      }
      const parentPlan = tariffPlans.find((plan) => plan.id === target.tariffPlanId);
      if (parentPlan?.usedOnIssuedInvoice) {
        return {
          ok: false,
          error: 'Không thể xóa bậc của biểu giá đã dùng trên hóa đơn phát hành.',
        };
      }
      setTariffTiers((prev) => prev.filter((t) => t.id !== id));
      return { ok: true };
    },
    [tariffPlans, tariffTiers],
  );

  const createService = React.useCallback(
    (input: CreateServiceInput): ActionResult<ServiceSampleItem> => {
      const normalizedCode = input.code.trim().toUpperCase().replace(/\s+/g, '_');
      const trimmedName = input.name.trim();
      if (normalizedCode.length < 2) {
        return { ok: false, error: 'Mã dịch vụ cần tối thiểu 2 ký tự.' };
      }
      if (trimmedName.length < 2) {
        return { ok: false, error: 'Tên dịch vụ cần tối thiểu 2 ký tự.' };
      }
      if (services.some((s) => s.code.toUpperCase() === normalizedCode)) {
        return { ok: false, error: `Mã dịch vụ "${normalizedCode}" đã tồn tại.` };
      }

      if (input.initialRateVnd !== undefined) {
        if (!Number.isSafeInteger(input.initialRateVnd) || input.initialRateVnd < 0) {
          return { ok: false, error: 'Đơn giá khởi tạo phải là số nguyên không âm (VNĐ).' };
        }
        if (!input.initialValidFrom) {
          return { ok: false, error: 'Cần chọn ngày bắt đầu hiệu lực cho mức giá đầu tiên.' };
        }
        if (input.initialValidTo && input.initialValidTo < input.initialValidFrom) {
          return { ok: false, error: 'Ngày kết thúc không được nhỏ hơn ngày bắt đầu.' };
        }
      }

      const serviceId = `svc-${Date.now()}`;
      const newService: ServiceSampleItem = {
        id: serviceId,
        code: normalizedCode,
        name: trimmedName,
        billingBasis: input.billingBasis,
        active: input.active,
        referencedByContract: false,
      };
      setServices((prev) => [newService, ...prev]);

      if (input.initialRateVnd !== undefined && input.initialValidFrom) {
        const newRate: ServiceRateSampleItem = {
          id: `sr-${Date.now()}`,
          serviceId,
          validFrom: input.initialValidFrom,
          validTo: input.initialValidTo ?? null,
          amountVnd: input.initialRateVnd,
          usedOnIssuedInvoice: false,
        };
        setServiceRates((prev) => [newRate, ...prev]);
      }

      return { ok: true, data: newService };
    },
    [services],
  );

  const updateService = React.useCallback(
    (id: string, input: UpdateServiceInput): ActionResult<ServiceSampleItem> => {
      const target = services.find((s) => s.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy dịch vụ.' };
      }
      const normalizedCode = input.code.trim().toUpperCase().replace(/\s+/g, '_');
      const trimmedName = input.name.trim();
      if (normalizedCode.length < 2) {
        return { ok: false, error: 'Mã dịch vụ cần tối thiểu 2 ký tự.' };
      }
      if (trimmedName.length < 2) {
        return { ok: false, error: 'Tên dịch vụ cần tối thiểu 2 ký tự.' };
      }
      if (services.some((s) => s.id !== id && s.code.toUpperCase() === normalizedCode)) {
        return { ok: false, error: `Mã dịch vụ "${normalizedCode}" đã tồn tại.` };
      }
      const updated: ServiceSampleItem = {
        ...target,
        code: normalizedCode,
        name: trimmedName,
        billingBasis: input.billingBasis,
        active: input.active,
      };
      setServices((prev) => prev.map((s) => (s.id === id ? updated : s)));
      return { ok: true, data: updated };
    },
    [services],
  );

  const deleteService = React.useCallback(
    (id: string): ActionResult => {
      const target = services.find((s) => s.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy dịch vụ cần xóa.' };
      }
      if (target.referencedByContract) {
        return {
          ok: false,
          error:
            'Dịch vụ đang gắn với hợp đồng thuê, không thể xóa. Hãy chuyển sang trạng thái Tạm ngừng.',
        };
      }
      const hasUsedRate = serviceRates.some(
        (r) => r.serviceId === id && r.usedOnIssuedInvoice,
      );
      if (hasUsedRate) {
        return {
          ok: false,
          error: 'Dịch vụ có mức giá đã dùng trên hóa đơn phát hành, không thể xóa.',
        };
      }
      setServices((prev) => prev.filter((s) => s.id !== id));
      setServiceRates((prev) => prev.filter((r) => r.serviceId !== id));
      return { ok: true };
    },
    [services, serviceRates],
  );

  const createServiceRate = React.useCallback(
    (input: ServiceRateMutationInput): ActionResult<ServiceRateSampleItem> => {
      if (!services.some((s) => s.id === input.serviceId)) {
        return { ok: false, error: 'Không tìm thấy dịch vụ.' };
      }
      if (!input.validFrom) {
        return { ok: false, error: 'Bắt buộc chọn ngày bắt đầu hiệu lực.' };
      }
      if (input.validTo && input.validTo < input.validFrom) {
        return { ok: false, error: 'Ngày kết thúc không được nhỏ hơn ngày bắt đầu.' };
      }
      if (!Number.isSafeInteger(input.amountVnd) || input.amountVnd < 0) {
        return { ok: false, error: 'Đơn giá dịch vụ phải là số nguyên không âm (VNĐ).' };
      }
      const overlap = serviceRates.find(
        (r) =>
          r.serviceId === input.serviceId &&
          isDateRangesOverlap(input.validFrom, input.validTo, r.validFrom, r.validTo),
      );
      if (overlap) {
        return {
          ok: false,
          error: `Khoảng thời hiệu bị chồng với mức giá ${overlap.validFrom} – ${overlap.validTo ?? '∞'}.`,
        };
      }
      const created: ServiceRateSampleItem = {
        id: `sr-${Date.now()}`,
        serviceId: input.serviceId,
        validFrom: input.validFrom,
        validTo: input.validTo,
        amountVnd: input.amountVnd,
        usedOnIssuedInvoice: false,
      };
      setServiceRates((prev) => [created, ...prev]);
      return { ok: true, data: created };
    },
    [services, serviceRates],
  );

  const updateServiceRate = React.useCallback(
    (
      id: string,
      input: Omit<ServiceRateMutationInput, 'serviceId'>,
    ): ActionResult<ServiceRateSampleItem> => {
      const target = serviceRates.find((r) => r.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy mức giá.' };
      }
      if (target.usedOnIssuedInvoice) {
        return {
          ok: false,
          error:
            'Mức giá đã dùng trên hóa đơn phát hành nên bất biến; vui lòng tạo phiên bản thời hiệu mới.',
        };
      }
      if (!input.validFrom) {
        return { ok: false, error: 'Bắt buộc chọn ngày bắt đầu hiệu lực.' };
      }
      if (input.validTo && input.validTo < input.validFrom) {
        return { ok: false, error: 'Ngày kết thúc không được nhỏ hơn ngày bắt đầu.' };
      }
      if (!Number.isSafeInteger(input.amountVnd) || input.amountVnd < 0) {
        return { ok: false, error: 'Đơn giá dịch vụ phải là số nguyên không âm (VNĐ).' };
      }
      const overlap = serviceRates.find(
        (r) =>
          r.id !== id &&
          r.serviceId === target.serviceId &&
          isDateRangesOverlap(input.validFrom, input.validTo, r.validFrom, r.validTo),
      );
      if (overlap) {
        return {
          ok: false,
          error: `Khoảng thời hiệu bị chồng với mức giá ${overlap.validFrom} – ${overlap.validTo ?? '∞'}.`,
        };
      }
      const updated: ServiceRateSampleItem = {
        ...target,
        validFrom: input.validFrom,
        validTo: input.validTo,
        amountVnd: input.amountVnd,
      };
      setServiceRates((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return { ok: true, data: updated };
    },
    [serviceRates],
  );

  const deleteServiceRate = React.useCallback(
    (id: string): ActionResult => {
      const target = serviceRates.find((r) => r.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy mức giá cần xóa.' };
      }
      if (target.usedOnIssuedInvoice) {
        return {
          ok: false,
          error: 'Không thể xóa mức giá đã dùng trên hóa đơn phát hành.',
        };
      }
      setServiceRates((prev) => prev.filter((r) => r.id !== id));
      return { ok: true };
    },
    [serviceRates],
  );

  const updatePropertySettings = React.useCallback(
    (input: UpdatePropertySettingsInput): ActionResult<PropertySettingsSampleItem> => {
      const trimmedName = input.name.trim();
      const trimmedAddress = input.address.trim();
      const trimmedTimezone = input.timezone.trim();

      if (trimmedName.length < 2) {
        return { ok: false, error: 'Tên cơ sở / tòa nhà cần tối thiểu 2 ký tự.' };
      }
      if (trimmedAddress.length < 5) {
        return { ok: false, error: 'Địa chỉ cơ sở cần rõ ràng (tối thiểu 5 ký tự).' };
      }
      if (!trimmedTimezone) {
        return { ok: false, error: 'Vui lòng chọn múi giờ vận hành cho cơ sở.' };
      }
      if (
        !Number.isSafeInteger(input.billingCloseDay) ||
        input.billingCloseDay < 1 ||
        input.billingCloseDay > 28
      ) {
        return {
          ok: false,
          error: 'Ngày chốt kỳ hàng tháng phải là số nguyên từ 1 đến 28.',
        };
      }
      if (!Number.isSafeInteger(input.dueDays) || input.dueDays < 0 || input.dueDays > 90) {
        return {
          ok: false,
          error: 'Số ngày hạn thanh toán phải là số nguyên không âm (0–90 ngày).',
        };
      }

      const updated: PropertySettingsSampleItem = {
        id: 1,
        name: trimmedName,
        address: trimmedAddress,
        timezone: trimmedTimezone,
        billingCloseDay: input.billingCloseDay,
        dueDays: input.dueDays,
        updatedAt: formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue()),
      };
      setPropertySettings(updated);
      return { ok: true, data: updated };
    },
    [],
  );

  const createFloor = React.useCallback(
    (input: FloorMutationInput): ActionResult<FloorSampleItem> => {
      const trimmedName = input.name.trim();
      if (!trimmedName) {
        return { ok: false, error: 'Tên tầng không được để trống.' };
      }
      if (!Number.isSafeInteger(input.sortOrder)) {
        return { ok: false, error: 'Thứ tự sắp xếp tầng phải là số nguyên hợp lệ.' };
      }
      if (
        floors.some(
          (floor) => floor.name.trim().toLowerCase() === trimmedName.toLowerCase(),
        )
      ) {
        return { ok: false, error: `Tầng "${trimmedName}" đã tồn tại.` };
      }
      if (floors.some((floor) => floor.sortOrder === input.sortOrder)) {
        return {
          ok: false,
          error: `Thứ tự sắp xếp ${input.sortOrder} đã được dùng bởi tầng khác (sort_order phải duy nhất).`,
        };
      }

      const newFloor: FloorSampleItem = {
        id: `floor-${Date.now()}`,
        name: trimmedName,
        sortOrder: input.sortOrder,
        roomCount: 0,
      };
      setFloors((prev) => [...prev, newFloor].sort((a, b) => a.sortOrder - b.sortOrder));
      return { ok: true, data: newFloor };
    },
    [floors],
  );

  const updateFloor = React.useCallback(
    (id: string, input: FloorMutationInput): ActionResult<FloorSampleItem> => {
      const target = floors.find((floor) => floor.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy tầng cần cập nhật.' };
      }
      const trimmedName = input.name.trim();
      if (!trimmedName) {
        return { ok: false, error: 'Tên tầng không được để trống.' };
      }
      if (!Number.isSafeInteger(input.sortOrder)) {
        return { ok: false, error: 'Thứ tự sắp xếp tầng phải là số nguyên hợp lệ.' };
      }
      if (
        floors.some(
          (floor) =>
            floor.id !== id &&
            floor.name.trim().toLowerCase() === trimmedName.toLowerCase(),
        )
      ) {
        return { ok: false, error: `Tầng "${trimmedName}" đã tồn tại.` };
      }
      if (floors.some((floor) => floor.id !== id && floor.sortOrder === input.sortOrder)) {
        return {
          ok: false,
          error: `Thứ tự sắp xếp ${input.sortOrder} đã được dùng bởi tầng khác (sort_order phải duy nhất).`,
        };
      }

      const updated: FloorSampleItem = {
        ...target,
        name: trimmedName,
        sortOrder: input.sortOrder,
      };
      setFloors((prev) =>
        prev
          .map((floor) => (floor.id === id ? updated : floor))
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
      return { ok: true, data: updated };
    },
    [floors],
  );

  const deleteFloor = React.useCallback(
    (id: string): ActionResult => {
      const target = floors.find((floor) => floor.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy tầng cần xóa.' };
      }
      if (target.roomCount > 0) {
        return {
          ok: false,
          error: `Tầng "${target.name}" đang có ${target.roomCount} phòng tham chiếu, không thể xóa (ON DELETE RESTRICT).`,
        };
      }
      setFloors((prev) => prev.filter((floor) => floor.id !== id));
      return { ok: true };
    },
    [floors],
  );

  const resolveNoticeRecipients = React.useCallback(
    (
      audience: NoticeAudience,
      residentIds: string[],
      previousRecipients?: NoticeRecipientReadItem[],
    ): { recipientIds: string[]; recipients: NoticeRecipientReadItem[] } => {
      const existingReadMap = new Map(
        (previousRecipients ?? []).map((item) => [item.residentId, item.readAt]),
      );
      const selectedDirectory =
        audience === 'all_residents'
          ? SAMPLE_RESIDENT_DIRECTORY
          : SAMPLE_RESIDENT_DIRECTORY.filter((item) => residentIds.includes(item.id));
      return {
        recipientIds: selectedDirectory.map((item) => item.id),
        recipients: selectedDirectory.map((item) => ({
          residentId: item.id,
          roomCode: item.roomCode,
          residentName: item.fullName,
          readAt: existingReadMap.get(item.id) ?? null,
        })),
      };
    },
    [],
  );

  const createNotice = React.useCallback(
    (input: CreateNoticeInput): ActionResult<NoticeSampleItem> => {
      const trimmedTitle = input.title.trim();
      const trimmedBody = input.body.trim();
      if (trimmedTitle.length < 3) {
        return { ok: false, error: 'Tiêu đề thông báo cần tối thiểu 3 ký tự.' };
      }
      if (trimmedBody.length < 10) {
        return { ok: false, error: 'Nội dung thông báo cần tối thiểu 10 ký tự.' };
      }
      if (input.audience === 'selected_residents' && input.residentIds.length === 0) {
        return {
          ok: false,
          error: 'Vui lòng chọn ít nhất một cư dân nhận thông báo.',
        };
      }

      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const { recipientIds, recipients } = resolveNoticeRecipients(
        input.audience,
        input.residentIds,
      );
      const isPublished = input.publishImmediately;

      const revisions: NoticeRevisionItem[] = isPublished
        ? [
            {
              version: 1,
              title: trimmedTitle,
              body: trimmedBody,
              importance: input.importance,
              audience: input.audience,
              actorName: input.actorName,
              occurredAt: nowDisplay,
              changeNote: 'Phát hành thông báo lần đầu.',
            },
          ]
        : [];

      const created: NoticeSampleItem = {
        id: `ntc-${Date.now()}`,
        title: trimmedTitle,
        body: trimmedBody,
        importance: input.importance,
        audience: input.audience,
        status: isPublished ? 'published' : 'draft',
        version: 1,
        authorName: input.actorName,
        createdAt: nowDisplay,
        updatedAt: nowDisplay,
        publishedAt: isPublished ? nowDisplay : null,
        withdrawnAt: null,
        recipientIds,
        recipients,
        attachments: [...input.attachments],
        revisions,
      };

      setNotices((prev) => [created, ...prev]);
      return { ok: true, data: created };
    },
    [resolveNoticeRecipients],
  );

  const reviseNotice = React.useCallback(
    (id: string, input: ReviseNoticeInput): ActionResult<NoticeSampleItem> => {
      const target = notices.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy thông báo cần cập nhật.' };
      }
      if (target.status === 'withdrawn') {
        return {
          ok: false,
          error: 'Thông báo đã thu hồi không thể chỉnh sửa; hãy tạo thông báo mới nếu cần.',
        };
      }

      const trimmedTitle = input.title.trim();
      const trimmedBody = input.body.trim();
      if (trimmedTitle.length < 3) {
        return { ok: false, error: 'Tiêu đề thông báo cần tối thiểu 3 ký tự.' };
      }
      if (trimmedBody.length < 10) {
        return { ok: false, error: 'Nội dung thông báo cần tối thiểu 10 ký tự.' };
      }
      if (input.audience === 'selected_residents' && input.residentIds.length === 0) {
        return {
          ok: false,
          error: 'Vui lòng chọn ít nhất một cư dân nhận thông báo.',
        };
      }

      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const { recipientIds, recipients } = resolveNoticeRecipients(
        input.audience,
        input.residentIds,
        target.recipients,
      );

      if (target.status === 'draft') {
        const updatedDraft: NoticeSampleItem = {
          ...target,
          title: trimmedTitle,
          body: trimmedBody,
          importance: input.importance,
          audience: input.audience,
          updatedAt: nowDisplay,
          recipientIds,
          recipients,
          attachments: [...input.attachments],
        };
        setNotices((prev) => prev.map((item) => (item.id === id ? updatedDraft : item)));
        return { ok: true, data: updatedDraft };
      }

      const nextVersion = target.version + 1;
      const newRevision: NoticeRevisionItem = {
        version: nextVersion,
        title: trimmedTitle,
        body: trimmedBody,
        importance: input.importance,
        audience: input.audience,
        actorName: input.actorName,
        occurredAt: nowDisplay,
        changeNote:
          input.changeNote?.trim() || `Cập nhật nội dung thông báo lên phiên bản v${nextVersion}.`,
      };

      const updatedPublished: NoticeSampleItem = {
        ...target,
        title: trimmedTitle,
        body: trimmedBody,
        importance: input.importance,
        audience: input.audience,
        version: nextVersion,
        updatedAt: nowDisplay,
        recipientIds,
        recipients,
        attachments: [...input.attachments],
        revisions: [newRevision, ...target.revisions],
      };

      setNotices((prev) => prev.map((item) => (item.id === id ? updatedPublished : item)));
      return { ok: true, data: updatedPublished };
    },
    [notices, resolveNoticeRecipients],
  );

  const publishNotice = React.useCallback(
    (id: string, actorName: string): ActionResult<NoticeSampleItem> => {
      const target = notices.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy thông báo cần phát hành.' };
      }
      if (target.status !== 'draft') {
        return { ok: false, error: 'Chỉ bản nháp mới có thể phát hành lên bảng tin.' };
      }
      if (target.recipientIds.length === 0) {
        return {
          ok: false,
          error: 'Thông báo chưa có cư dân nhận hợp lệ; vui lòng chỉnh sửa trước khi phát hành.',
        };
      }

      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const firstRevision: NoticeRevisionItem = {
        version: target.version,
        title: target.title,
        body: target.body,
        importance: target.importance,
        audience: target.audience,
        actorName,
        occurredAt: nowDisplay,
        changeNote: 'Phát hành bản tin từ bản nháp.',
      };

      const published: NoticeSampleItem = {
        ...target,
        status: 'published',
        publishedAt: nowDisplay,
        updatedAt: nowDisplay,
        revisions: [firstRevision, ...target.revisions],
      };

      setNotices((prev) => prev.map((item) => (item.id === id ? published : item)));
      return { ok: true, data: published };
    },
    [notices],
  );

  const withdrawNotice = React.useCallback(
    (id: string, input: WithdrawNoticeInput): ActionResult<NoticeSampleItem> => {
      const target = notices.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy thông báo cần thu hồi.' };
      }
      if (target.status !== 'published') {
        return {
          ok: false,
          error: 'Chỉ thông báo đang phát hành mới có thể thu hồi.',
        };
      }
      const trimmedReason = input.reason.trim();
      if (trimmedReason.length < 3) {
        return {
          ok: false,
          error: 'Vui lòng nhập lý do thu hồi thông báo (tối thiểu 3 ký tự).',
        };
      }

      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const withdrawn: NoticeSampleItem = {
        ...target,
        status: 'withdrawn',
        updatedAt: nowDisplay,
        withdrawnAt: nowDisplay,
        withdrawnBy: input.actorName,
        withdrawalReason: trimmedReason,
      };

      setNotices((prev) => prev.map((item) => (item.id === id ? withdrawn : item)));
      return { ok: true, data: withdrawn };
    },
    [notices],
  );

  const deleteDraftNotice = React.useCallback(
    (id: string): ActionResult => {
      const target = notices.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy thông báo cần xóa.' };
      }
      if (target.status !== 'draft') {
        return {
          ok: false,
          error:
            'Không thể xóa thông báo đã phát hành hoặc đã thu hồi để bảo toàn lịch sử (dùng thao tác Thu hồi).',
        };
      }
      setNotices((prev) => prev.filter((item) => item.id !== id));
      return { ok: true };
    },
    [notices],
  );

  const createTicket = React.useCallback(
    (input: CreateTicketInput): ActionResult<TicketSampleItem> => {
      const resident = SAMPLE_RESIDENT_DIRECTORY.find((r) => r.roomCode === input.roomCode);
      if (!resident) {
        return { ok: false, error: 'Không tìm thấy phòng hợp lệ trong cơ sở.' };
      }
      const trimmedTitle = input.title.trim();
      const trimmedDesc = input.description.trim();
      if (trimmedTitle.length < 3) {
        return { ok: false, error: 'Tiêu đề sự cố cần tối thiểu 3 ký tự.' };
      }
      if (trimmedDesc.length < 5) {
        return { ok: false, error: 'Mô tả sự cố cần tối thiểu 5 ký tự.' };
      }
      const assignee = input.assigneeId
        ? SAMPLE_STAFF_ASSIGNEES.find((s) => s.id === input.assigneeId) ?? null
        : null;
      if (input.assigneeId && !assignee) {
        return { ok: false, error: 'Người phụ trách phải là tài khoản admin hoặc manager.' };
      }

      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const seq = String(tickets.length + 1).padStart(2, '0');
      const ticketNumber = `TK-2611${seq}`;
      const initialStatus = assignee ? 'assigned' : 'new';

      const created: TicketSampleItem = {
        id: `tkt-${Date.now()}`,
        ticketNumber,
        roomCode: resident.roomCode,
        residentId: resident.id,
        residentName: resident.fullName,
        title: trimmedTitle,
        description: trimmedDesc,
        category: input.category,
        priority: input.priority,
        status: initialStatus,
        version: 1,
        assigneeId: assignee?.id ?? null,
        assigneeName: assignee?.name ?? null,
        costVnd: 0,
        costAllocation: 'none',
        rating: null,
        acceptanceNote: null,
        attachments: [...input.attachments],
        workLogs: [
          {
            id: `wl-${Date.now()}`,
            actorName: input.actorName,
            action: initialStatus,
            note: assignee
              ? `Tạo yêu cầu vận hành và phân công cho ${assignee.name}.`
              : 'Tạo yêu cầu vận hành mới.',
            createdAt: nowDisplay,
          },
        ],
        createdAt: nowDisplay,
        updatedAt: nowDisplay,
      };

      setTickets((prev) => [created, ...prev]);
      return { ok: true, data: created };
    },
    [tickets.length],
  );

  const updateTicket = React.useCallback(
    (id: string, input: UpdateTicketInput): ActionResult<TicketSampleItem> => {
      const target = tickets.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy yêu cầu sửa chữa.' };
      }
      if (target.status === 'completed') {
        return {
          ok: false,
          error: 'Yêu cầu đã được cư dân nghiệm thu hoàn tất, không thể chỉnh sửa.',
        };
      }
      if (target.version !== input.expectedVersion) {
        return {
          ok: false,
          error: 'Yêu cầu vừa được cập nhật ở phiên bản khác. Vui lòng tải lại trước khi lưu.',
        };
      }

      let nextAssigneeId = target.assigneeId;
      let nextAssigneeName = target.assigneeName;
      if (input.assigneeId !== undefined) {
        if (input.assigneeId === null || input.assigneeId === '') {
          nextAssigneeId = null;
          nextAssigneeName = null;
        } else {
          const staff = SAMPLE_STAFF_ASSIGNEES.find((s) => s.id === input.assigneeId);
          if (!staff) {
            return {
              ok: false,
              error: 'Người phụ trách phải là tài khoản admin hoặc manager hợp lệ.',
            };
          }
          nextAssigneeId = staff.id;
          nextAssigneeName = staff.name;
        }
      }

      const nextCostVnd = input.costVnd !== undefined ? input.costVnd : target.costVnd;
      if (!Number.isFinite(nextCostVnd) || nextCostVnd < 0) {
        return { ok: false, error: 'Chi phí sửa chữa không được âm.' };
      }
      const nextAllocation = input.costAllocation ?? target.costAllocation;
      if (nextAllocation !== 'none' && nextCostVnd <= 0) {
        return {
          ok: false,
          error: 'Vui lòng nhập số tiền lớn hơn 0 khi chọn Chi tòa nhà hoặc Phụ thu cư dân.',
        };
      }

      const nextStatus = input.status ?? target.status;
      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const trimmedNote = input.workLogNote?.trim();

      const autoNoteParts: string[] = [];
      if (input.status && input.status !== target.status) {
        const statusLabelMap: Record<OperatorTicketStatus, string> = {
          new: 'Mới tiếp nhận',
          assigned: 'Đã phân công',
          in_progress: 'Đang xử lý',
          awaiting_acceptance: 'Chờ nghiệm thu',
        };
        autoNoteParts.push(`Chuyển trạng thái → ${statusLabelMap[input.status]}`);
      }
      if (input.assigneeId !== undefined && nextAssigneeId !== target.assigneeId) {
        autoNoteParts.push(
          nextAssigneeName ? `Phân công ${nextAssigneeName}` : 'Gỡ người phụ trách',
        );
      }
      if (
        (input.costVnd !== undefined && nextCostVnd !== target.costVnd) ||
        (input.costAllocation !== undefined && nextAllocation !== target.costAllocation)
      ) {
        const allocLabel =
          nextAllocation === 'expense'
            ? 'Chi tòa nhà'
            : nextAllocation === 'surcharge'
              ? 'Phụ thu cư dân'
              : 'Không phát sinh';
        autoNoteParts.push(
          `Chi phí: ${nextCostVnd.toLocaleString('vi-VN')} đ (${allocLabel})`,
        );
      }

      const logNote = trimmedNote || autoNoteParts.join(' · ');
      const newLogs: TicketWorkLogItem[] = logNote
        ? [
            ...target.workLogs,
            {
              id: `wl-${Date.now()}`,
              actorName: input.actorName,
              action: input.status ?? 'updated',
              note: logNote,
              createdAt: nowDisplay,
            },
          ]
        : target.workLogs;

      const shouldRecordExpense =
        nextAllocation === 'expense' &&
        nextCostVnd > 0 &&
        !target.expenseRecordedToLedger;

      const updated: TicketSampleItem = {
        ...target,
        status: nextStatus,
        version: target.version + 1,
        assigneeId: nextAssigneeId,
        assigneeName: nextAssigneeName,
        externalContractorNote:
          input.externalContractorNote !== undefined
            ? input.externalContractorNote.trim() || undefined
            : target.externalContractorNote,
        costVnd: Math.round(nextCostVnd),
        costAllocation: nextAllocation,
        expenseRecordedToLedger: target.expenseRecordedToLedger || shouldRecordExpense,
        workLogs: newLogs,
        updatedAt: nowDisplay,
      };

      setTickets((prev) => prev.map((item) => (item.id === id ? updated : item)));

      if (shouldRecordExpense) {
        const ledgerEntry: CashLedgerSampleItem = {
          id: `cl-tkt-${Date.now()}`,
          occurredAt: nowDisplay,
          direction: 'out',
          category: 'Chi phí sửa chữa',
          description: `Chi sửa chữa ${target.ticketNumber} — Phòng ${target.roomCode}`,
          detail: target.title,
          amountVnd: Math.round(nextCostVnd),
          actorName: input.actorName,
          channelLabel: 'Chi vận hành',
          evidenceCode: target.ticketNumber,
        };
        setCashLedger((prev) => [ledgerEntry, ...prev]);
      }

      return { ok: true, data: updated };
    },
    [tickets],
  );

  const addTicketWorkLog = React.useCallback(
    (id: string, input: AddTicketWorkLogInput): ActionResult<TicketSampleItem> => {
      const target = tickets.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Không tìm thấy yêu cầu sửa chữa.' };
      }
      const trimmedNote = input.note.trim();
      if (trimmedNote.length < 2) {
        return { ok: false, error: 'Nội dung ghi chú công việc cần tối thiểu 2 ký tự.' };
      }
      const nowDisplay = formatDateTimeInputToDisplay(getCurrentDateTimeLocalValue());
      const updated: TicketSampleItem = {
        ...target,
        version: target.version + 1,
        updatedAt: nowDisplay,
        workLogs: [
          ...target.workLogs,
          {
            id: `wl-${Date.now()}`,
            actorName: input.actorName,
            action: 'note',
            note: trimmedNote,
            createdAt: nowDisplay,
          },
        ],
      };
      setTickets((prev) => prev.map((item) => (item.id === id ? updated : item)));
      return { ok: true, data: updated };
    },
    [tickets],
  );

  const reconciliationSeries = React.useMemo<readonly BillingReconciliationPoint[]>(() => {
    const currentT10Billed = invoices
      .filter((item) => item.billingPeriodId === 'bp-2026-10')
      .reduce((sum, item) => sum + item.currentTotalVnd, 0);
    const currentT10Paid = invoices
      .filter((item) => item.billingPeriodId === 'bp-2026-10')
      .reduce((sum, item) => sum + item.paidVnd, 0);

    const deltaBilled = currentT10Billed - BASELINE_T10_BILLED_VND;
    const deltaPaid = currentT10Paid - BASELINE_T10_PAID_VND;

    return BILLING_RECONCILIATION_SERIES.map((point) =>
      point.month === 'T10/26'
        ? {
            ...point,
            issuedVnd: point.issuedVnd + deltaBilled,
            collectedVnd: point.collectedVnd + deltaPaid,
          }
        : point,
    );
  }, [invoices]);

  const utilitySeries = React.useMemo<readonly UtilitySeriesPoint[]>(() => {
    const currentT10Elec = readings
      .filter(
        (item) => item.billingPeriodId === 'bp-2026-10' && item.utility === 'electricity',
      )
      .reduce((sum, item) => sum + item.consumption, 0);
    const currentT10Water = readings
      .filter((item) => item.billingPeriodId === 'bp-2026-10' && item.utility === 'water')
      .reduce((sum, item) => sum + item.consumption, 0);

    const deltaElec = roundQuantity(currentT10Elec - BASELINE_T10_ELEC_KWH);
    const deltaWater = roundQuantity(currentT10Water - BASELINE_T10_WATER_M3);

    return UTILITY_SERIES_DATA.map((point) =>
      point.month === 'T10/26'
        ? {
            ...point,
            electricityKwh: Math.max(0, roundQuantity(point.electricityKwh + deltaElec)),
            waterCubicMeters: Math.max(0, roundQuantity(point.waterCubicMeters + deltaWater)),
          }
        : point,
    );
  }, [readings]);

  const totalOutstandingVnd = React.useMemo(
    () => invoices.reduce((sum, item) => sum + item.outstandingVnd, 0),
    [invoices],
  );

  const value = React.useMemo<AdminSampleStoreValue>(
    () => ({
      propertySettings,
      floors,
      readings,
      invoices,
      cashLedger,
      notices,
      tickets,
      tariffPlans,
      tariffTiers,
      services,
      serviceRates,
      reconciliationSeries,
      utilitySeries,
      totalOutstandingVnd:
        totalOutstandingVnd === FACILITY_SUMMARY.totalOutstandingVnd
          ? FACILITY_SUMMARY.totalOutstandingVnd
          : totalOutstandingVnd,
      getLatestReadingSuggestion,
      recordManualReading,
      correctUnusedManualReading,
      getPreflightSummary,
      issueInvoiceBatch,
      recordManualPayment,
      resolvePaymentExcess,
      recordCashEntry,
      createTariffPlan,
      updateTariffPlan,
      deleteTariffPlan,
      createTariffTier,
      updateTariffTier,
      deleteTariffTier,
      createService,
      updateService,
      deleteService,
      createServiceRate,
      updateServiceRate,
      deleteServiceRate,
      updatePropertySettings,
      createFloor,
      updateFloor,
      deleteFloor,
      createNotice,
      reviseNotice,
      publishNotice,
      withdrawNotice,
      deleteDraftNotice,
      createTicket,
      updateTicket,
      addTicketWorkLog,
    }),
    [
      propertySettings,
      floors,
      readings,
      invoices,
      cashLedger,
      notices,
      tickets,
      tariffPlans,
      tariffTiers,
      services,
      serviceRates,
      reconciliationSeries,
      utilitySeries,
      totalOutstandingVnd,
      getLatestReadingSuggestion,
      recordManualReading,
      correctUnusedManualReading,
      getPreflightSummary,
      issueInvoiceBatch,
      recordManualPayment,
      resolvePaymentExcess,
      recordCashEntry,
      createTariffPlan,
      updateTariffPlan,
      deleteTariffPlan,
      createTariffTier,
      updateTariffTier,
      deleteTariffTier,
      createService,
      updateService,
      deleteService,
      createServiceRate,
      updateServiceRate,
      deleteServiceRate,
      updatePropertySettings,
      createFloor,
      updateFloor,
      deleteFloor,
      createNotice,
      reviseNotice,
      publishNotice,
      withdrawNotice,
      deleteDraftNotice,
      createTicket,
      updateTicket,
      addTicketWorkLog,
    ],
  );

  return (
    <AdminSampleStoreContext.Provider value={value}>
      {children}
    </AdminSampleStoreContext.Provider>
  );
}

export function useAdminSampleStore(): AdminSampleStoreValue {
  const ctx = React.useContext(AdminSampleStoreContext);
  if (!ctx) {
    throw new Error('useAdminSampleStore phải được dùng bên trong AdminSampleStoreProvider.');
  }
  return ctx;
}
