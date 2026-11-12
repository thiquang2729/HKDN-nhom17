import * as React from 'react';
import {
  BILLING_RECONCILIATION_SERIES,
  CASH_LEDGER_SAMPLE_ITEMS,
  FACILITY_SUMMARY,
  INVOICE_SAMPLE_ITEMS,
  MANUAL_READING_SAMPLE_ITEMS,
  SAMPLE_BILLING_PERIODS,
  SAMPLE_ROOM_CONTRACTS,
  SAMPLE_TARIFFS,
  UTILITY_SERIES_DATA,
  type BillingPeriodSampleItem,
  type BillingReconciliationPoint,
  type CashLedgerSampleItem,
  type InvoiceLineItem,
  type InvoiceSampleItem,
  type ManualPaymentRecord,
  type ManualReadingSampleItem,
  type PaymentChannel,
  type ReadingPurpose,
  type RoomContractSampleItem,
  type UtilityKind,
  type UtilitySeriesPoint,
} from '@/features/admin/data/sample-portal-data';
import { formatDateTimeInputToDisplay } from '@/features/admin/lib/format';
import type { AdminPortalRole } from '@/features/admin/navigation/admin-navigation';

export type ActionResult<T = void> =
  | ({ ok: true } & (T extends void ? Record<string, never> : { data: T }))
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

interface AdminSampleStoreValue {
  readings: readonly ManualReadingSampleItem[];
  invoices: readonly InvoiceSampleItem[];
  cashLedger: readonly CashLedgerSampleItem[];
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
      readings,
      invoices,
      cashLedger,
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
    }),
    [
      readings,
      invoices,
      cashLedger,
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
