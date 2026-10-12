import type { RealtimeEvent } from '@hkdn/contracts';

export type UtilityType = 'electricity' | 'water';
export type MeterStatus = 'active' | 'offline' | 'overload' | 'retired';

export interface MeterReadingRecord {
  id: string;
  meterId: string;
  value: number;
  unit: string;
  readAt: string;
  source: 'iot_gateway' | 'manual';
  recordedBy?: string;
  evidenceFileIds?: string[];
  evidenceUrl?: string;
  note?: string;
}

export interface MeterItem {
  id: string;
  code: string;
  roomId: string;
  roomCode: string;
  floor: string;
  residentName: string;
  utilityType: UtilityType;
  providerCode: string;
  providerDeviceId: string;
  serialNumber: string;
  measurementUnit: string;
  status: MeterStatus;
  lastReadingValue: number;
  lastReadingUnit: string;
  currentPowerW: number;
  thresholdPowerW: number;
  lastSeenAt: string;
  hasActiveAlert: boolean;
  activeAlertId?: string;
}

export interface EnergyAlertItem {
  id: string;
  meterId: string;
  meterCode: string;
  roomId: string;
  roomCode: string;
  floor: string;
  type: 'overload' | 'offline';
  severity: 'critical' | 'warning' | 'info';
  status: 'opened' | 'acknowledged';
  valueDetected: string;
  threshold: string;
  openedAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  note?: string;
}

export interface MeterSnapshotItem {
  id: string;
  billingPeriodId?: string;
  billingPeriodName: string;
  contractId?: string;
  contractNumber?: string;
  type: 'period_close' | 'move_out';
  meterId: string;
  meterCode: string;
  roomCode: string;
  frozenValue: number;
  unit: string;
  frozenAt: string;
  status: 'frozen' | 'pending_manual';
  isImmutable: boolean;
}

// Initial Mock Data matching Stitch design code.html
const initialMeters: MeterItem[] = [
  {
    id: 'm-402-e',
    code: 'MTR-E-402',
    roomId: 'room-402',
    roomCode: 'P.402',
    floor: 'Tầng 4',
    residentName: 'Nguyễn Bảo Trâm',
    utilityType: 'electricity',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-402E',
    serialNumber: 'SN-402-EL-2026',
    measurementUnit: 'kwh',
    status: 'overload',
    lastReadingValue: 1592.4,
    lastReadingUnit: 'kWh',
    currentPowerW: 4850,
    thresholdPowerW: 3500,
    lastSeenAt: 'Vừa xong',
    hasActiveAlert: true,
    activeAlertId: 'ALT-001',
  },
  {
    id: 'm-402-w',
    code: 'MTR-W-402',
    roomId: 'room-402',
    roomCode: 'P.402',
    floor: 'Tầng 4',
    residentName: 'Nguyễn Bảo Trâm',
    utilityType: 'water',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-402W',
    serialNumber: 'SN-402-WT-2026',
    measurementUnit: 'm3',
    status: 'active',
    lastReadingValue: 50.2,
    lastReadingUnit: 'm³',
    currentPowerW: 0,
    thresholdPowerW: 500,
    lastSeenAt: '1 phút trước',
    hasActiveAlert: false,
  },
  {
    id: 'm-205-e',
    code: 'MTR-E-205',
    roomId: 'room-205',
    roomCode: 'P.205',
    floor: 'Tầng 2',
    residentName: 'Trần Văn Bình',
    utilityType: 'electricity',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-205E',
    serialNumber: 'SN-205-EL-2025',
    measurementUnit: 'kwh',
    status: 'offline',
    lastReadingValue: 984.0,
    lastReadingUnit: 'kWh',
    currentPowerW: 0,
    thresholdPowerW: 3500,
    lastSeenAt: '125 phút trước',
    hasActiveAlert: true,
    activeAlertId: 'ALT-002',
  },
  {
    id: 'm-101-e',
    code: 'MTR-E-101',
    roomId: 'room-101',
    roomCode: 'P.101',
    floor: 'Tầng 1',
    residentName: 'Lê Hoàng Nam',
    utilityType: 'electricity',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-101E',
    serialNumber: 'SN-101-EL-2026',
    measurementUnit: 'kwh',
    status: 'active',
    lastReadingValue: 2140.8,
    lastReadingUnit: 'kWh',
    currentPowerW: 720,
    thresholdPowerW: 3500,
    lastSeenAt: '2 phút trước',
    hasActiveAlert: false,
  },
  {
    id: 'm-101-w',
    code: 'MTR-W-101',
    roomId: 'room-101',
    roomCode: 'P.101',
    floor: 'Tầng 1',
    residentName: 'Lê Hoàng Nam',
    utilityType: 'water',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-101W',
    serialNumber: 'SN-101-WT-2026',
    measurementUnit: 'm3',
    status: 'active',
    lastReadingValue: 78.5,
    lastReadingUnit: 'm³',
    currentPowerW: 15,
    thresholdPowerW: 500,
    lastSeenAt: '3 phút trước',
    hasActiveAlert: false,
  },
  {
    id: 'm-301-e',
    code: 'MTR-E-301',
    roomId: 'room-301',
    roomCode: 'P.301',
    floor: 'Tầng 3',
    residentName: 'Phạm Minh Tuấn',
    utilityType: 'electricity',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-301E',
    serialNumber: 'SN-301-EL-2026',
    measurementUnit: 'kwh',
    status: 'active',
    lastReadingValue: 1105.2,
    lastReadingUnit: 'kWh',
    currentPowerW: 1100,
    thresholdPowerW: 3500,
    lastSeenAt: '1 phút trước',
    hasActiveAlert: false,
  },
  {
    id: 'm-102-e',
    code: 'MTR-E-102',
    roomId: 'room-102',
    roomCode: 'P.102',
    floor: 'Tầng 1',
    residentName: 'Hoàng Yến',
    utilityType: 'electricity',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-102E',
    serialNumber: 'SN-102-EL-2026',
    measurementUnit: 'kwh',
    status: 'active',
    lastReadingValue: 860.5,
    lastReadingUnit: 'kWh',
    currentPowerW: 450,
    thresholdPowerW: 3500,
    lastSeenAt: '4 phút trước',
    hasActiveAlert: false,
  },
  {
    id: 'm-201-e',
    code: 'MTR-E-201',
    roomId: 'room-201',
    roomCode: 'P.201',
    floor: 'Tầng 2',
    residentName: 'Vũ Đức An',
    utilityType: 'electricity',
    providerCode: 'SIMULATED_MQTT',
    providerDeviceId: 'DEV-MQTT-201E',
    serialNumber: 'SN-201-EL-2026',
    measurementUnit: 'kwh',
    status: 'active',
    lastReadingValue: 1412.0,
    lastReadingUnit: 'kWh',
    currentPowerW: 610,
    thresholdPowerW: 3500,
    lastSeenAt: '2 phút trước',
    hasActiveAlert: false,
  },
];

const initialAlerts: EnergyAlertItem[] = [
  {
    id: 'ALT-001',
    meterId: 'm-402-e',
    meterCode: 'MTR-E-402',
    roomId: 'room-402',
    roomCode: 'P.402',
    floor: 'Tầng 4',
    type: 'overload',
    severity: 'critical',
    status: 'opened',
    valueDetected: '4.850 W',
    threshold: '3.500 W',
    openedAt: '10 phút trước',
  },
  {
    id: 'ALT-002',
    meterId: 'm-205-e',
    meterCode: 'MTR-E-205',
    roomId: 'room-205',
    roomCode: 'P.205',
    floor: 'Tầng 2',
    type: 'offline',
    severity: 'warning',
    status: 'opened',
    valueDetected: 'Mất tín hiệu > 120 phút',
    threshold: '15 phút không nhận tin',
    openedAt: '125 phút trước',
  },
  {
    id: 'ALT-003',
    meterId: 'm-301-e',
    meterCode: 'MTR-E-301',
    roomId: 'room-301',
    roomCode: 'P.301',
    floor: 'Tầng 3',
    type: 'overload',
    severity: 'critical',
    status: 'acknowledged',
    valueDetected: '4.120 W',
    threshold: '3.500 W',
    openedAt: '08:30 hôm nay',
    acknowledgedAt: '08:45 hôm nay',
    acknowledgedBy: 'Nguyễn Văn Kỹ Thuật',
    note: 'Cư dân đang dùng cùng lúc bình nóng lạnh và bếp từ. Đã liên hệ nhắc nhở.',
  },
];

const initialReadings: Record<string, MeterReadingRecord[]> = {
  'm-402-e': [
    {
      id: 'rd-402-3',
      meterId: 'm-402-e',
      value: 1592.4,
      unit: 'kWh',
      readAt: '01/10/2026 23:59:00',
      source: 'iot_gateway',
      note: 'Đọc tự động qua IoT Gateway',
    },
    {
      id: 'rd-402-2',
      meterId: 'm-402-e',
      value: 1450.0,
      unit: 'kWh',
      readAt: '01/09/2026 23:59:00',
      source: 'iot_gateway',
      note: 'Đọc tự động qua IoT Gateway',
    },
    {
      id: 'rd-402-1',
      meterId: 'm-402-e',
      value: 1298.0,
      unit: 'kWh',
      readAt: '01/08/2026 23:59:00',
      source: 'iot_gateway',
      note: 'Đọc tự động qua IoT Gateway',
    },
  ],
  'm-205-e': [
    {
      id: 'rd-205-2',
      meterId: 'm-205-e',
      value: 984.0,
      unit: 'kWh',
      readAt: '01/09/2026 23:59:00',
      source: 'iot_gateway',
      note: 'Đọc tự động qua IoT Gateway',
    },
    {
      id: 'rd-205-1',
      meterId: 'm-205-e',
      value: 840.0,
      unit: 'kWh',
      readAt: '01/08/2026 23:59:00',
      source: 'iot_gateway',
      note: 'Đọc tự động qua IoT Gateway',
    },
  ],
};

const initialSnapshots: MeterSnapshotItem[] = [
  {
    id: 'snp-09-402',
    billingPeriodId: 'bp-2026-09',
    billingPeriodName: 'Kỳ 09/2026',
    type: 'period_close',
    meterId: 'm-402-e',
    meterCode: 'MTR-E-402',
    roomCode: 'P.402',
    frozenValue: 1592.0,
    unit: 'kWh',
    frozenAt: '30/09/2026 23:59:59',
    status: 'frozen',
    isImmutable: true,
  },
  {
    id: 'snp-09-101',
    billingPeriodId: 'bp-2026-09',
    billingPeriodName: 'Kỳ 09/2026',
    type: 'period_close',
    meterId: 'm-101-e',
    meterCode: 'MTR-E-101',
    roomCode: 'P.101',
    frozenValue: 2140.0,
    unit: 'kWh',
    frozenAt: '30/09/2026 23:59:59',
    status: 'frozen',
    isImmutable: true,
  },
  {
    id: 'snp-08-402',
    billingPeriodId: 'bp-2026-08',
    billingPeriodName: 'Kỳ 08/2026',
    type: 'period_close',
    meterId: 'm-402-e',
    meterCode: 'MTR-E-402',
    roomCode: 'P.402',
    frozenValue: 1450.0,
    unit: 'kWh',
    frozenAt: '31/08/2026 23:59:59',
    status: 'frozen',
    isImmutable: true,
  },
  {
    id: 'snp-moveout-104',
    contractId: 'ct-2025-001',
    contractNumber: 'HD-2025-0104',
    billingPeriodName: 'Chốt trả phòng P.104',
    type: 'move_out',
    meterId: 'm-104-e',
    meterCode: 'MTR-E-104',
    roomCode: 'P.104',
    frozenValue: 1720.5,
    unit: 'kWh',
    frozenAt: '25/09/2026 14:30:00',
    status: 'frozen',
    isImmutable: true,
  },
];

// In-memory reactive state for client UI
class EnergyStore {
  private meters: MeterItem[] = [...initialMeters];
  private alerts: EnergyAlertItem[] = [...initialAlerts];
  private readings: Record<string, MeterReadingRecord[]> = { ...initialReadings };
  private snapshots: MeterSnapshotItem[] = [...initialSnapshots];
  private listeners: Set<() => void> = new Set();
  private realtimeSubscribers: Set<(event: RealtimeEvent) => void> = new Set();
  private intervalTimer: NodeJS.Timeout | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.startRealtimeSimulation();
    }
  }

  private startRealtimeSimulation() {
    if (this.intervalTimer) return;
    this.intervalTimer = setInterval(() => {
      // Simulate slight telemetry fluctuation on overload meter P.402
      const m402 = this.meters.find((m) => m.code === 'MTR-E-402');
      if (m402 && m402.status === 'overload') {
        const jitter = Math.floor(Math.random() * 60) - 30;
        const newPower = Math.max(4800, Math.min(4920, m402.currentPowerW + jitter));
        m402.currentPowerW = newPower;
        m402.lastSeenAt = 'Vừa xong';

        const event: RealtimeEvent = {
          eventId: 'evt-' + Date.now(),
          type: 'energy.telemetry.updated',
          tenantId: '00000000-0000-4000-8000-000000000002',
          occurredAt: new Date().toISOString(),
          correlationId: 'corr-' + Date.now(),
          version: Date.now(),
          resourceId: m402.id,
          payload: {
            meterId: m402.id,
            roomId: m402.roomId,
            powerW: newPower,
            observedAt: new Date().toISOString(),
          },
        };
        this.notifyRealtime(event);
      }
      this.notifyListeners();
    }, 4000);
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public subscribeRealtime(listener: (event: RealtimeEvent) => void): () => void {
    this.realtimeSubscribers.add(listener);
    return () => this.realtimeSubscribers.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach((l) => l());
  }

  private notifyRealtime(event: RealtimeEvent) {
    this.realtimeSubscribers.forEach((s) => s(event));
  }

  // --- API Simulation Methods ---

  public getMeters(): MeterItem[] {
    return [...this.meters];
  }

  public getMeterByCode(code: string): MeterItem | undefined {
    return this.meters.find((m) => m.code === code || m.id === code);
  }

  public createMeter(input: {
    roomCode: string;
    floor: string;
    utilityType: UtilityType;
    serialNumber: string;
    providerCode?: string;
  }): MeterItem {
    const nextNum = this.meters.length + 1;
    const prefix = input.utilityType === 'electricity' ? 'MTR-E' : 'MTR-W';
    const code = `${prefix}-${input.roomCode.replace(/\D/g, '') || nextNum}`;

    const newMeter: MeterItem = {
      id: 'm-' + Date.now(),
      code,
      roomId: 'room-' + input.roomCode,
      roomCode: input.roomCode,
      floor: input.floor,
      residentName: 'Chưa gán hợp đồng',
      utilityType: input.utilityType,
      providerCode: input.providerCode || 'SIMULATED_MQTT',
      providerDeviceId: `DEV-${code}`,
      serialNumber: input.serialNumber,
      measurementUnit: input.utilityType === 'electricity' ? 'kwh' : 'm3',
      status: 'active',
      lastReadingValue: 0,
      lastReadingUnit: input.utilityType === 'electricity' ? 'kWh' : 'm³',
      currentPowerW: 0,
      thresholdPowerW: input.utilityType === 'electricity' ? 3500 : 500,
      lastSeenAt: 'Vừa đăng ký',
      hasActiveAlert: false,
    };

    this.meters.unshift(newMeter);
    this.notifyListeners();
    return newMeter;
  }

  public getAlerts(): EnergyAlertItem[] {
    return [...this.alerts];
  }

  public acknowledgeAlert(alertId: string, note: string): boolean {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (!alert) return false;

    alert.status = 'acknowledged';
    alert.acknowledgedAt = 'Vừa xong';
    alert.acknowledgedBy = 'Ban quản trị HKDN';
    alert.note = note || 'Đã tiếp nhận và rà soát kỹ thuật.';

    // If meter had active alert, update flag
    const meter = this.meters.find((m) => m.id === alert.meterId || m.code === alert.meterCode);
    if (meter && alert.type === 'overload') {
      meter.status = 'active';
      meter.hasActiveAlert = false;
    }

    this.notifyListeners();
    return true;
  }

  public getReadings(meterId: string): MeterReadingRecord[] {
    const records = this.readings[meterId] || [];
    return [...records];
  }

  public addManualReading(
    meterCodeOrId: string,
    data: {
      value: number;
      readAt: string;
      note?: string;
      evidenceFileIds?: string[];
      evidenceUrl?: string;
      recordedBy?: string;
    }
  ): MeterReadingRecord {
    const meter = this.getMeterByCode(meterCodeOrId);
    if (!meter) throw new Error('Không tìm thấy công tơ');

    const newReading: MeterReadingRecord = {
      id: 'rd-' + Date.now(),
      meterId: meter.id,
      value: data.value,
      unit: meter.measurementUnit === 'kwh' ? 'kWh' : 'm³',
      readAt: data.readAt,
      source: 'manual',
      recordedBy: data.recordedBy || 'Ban quản trị HKDN',
      evidenceFileIds: data.evidenceFileIds || ['file-mock-evidence'],
      evidenceUrl: data.evidenceUrl,
      note: data.note,
    };

    if (!this.readings[meter.id]) {
      this.readings[meter.id] = [];
    }
    this.readings[meter.id].unshift(newReading);

    meter.lastReadingValue = data.value;
    meter.lastSeenAt = 'Vừa ghi nhận tay';
    if (meter.status === 'offline') {
      meter.status = 'active';
      meter.hasActiveAlert = false;
    }

    this.notifyListeners();
    return newReading;
  }

  public getSnapshots(): MeterSnapshotItem[] {
    return [...this.snapshots];
  }

  public triggerPeriodFreeze(periodName: string): { accepted: boolean; count: number } {
    // Generate new immutable snapshots for all active electricity meters
    const newItems: MeterSnapshotItem[] = this.meters.map((m) => ({
      id: 'snp-' + Date.now() + '-' + m.code,
      billingPeriodName: periodName,
      type: 'period_close',
      meterId: m.id,
      meterCode: m.code,
      roomCode: m.roomCode,
      frozenValue: m.lastReadingValue,
      unit: m.measurementUnit === 'kwh' ? 'kWh' : 'm³',
      frozenAt: new Date().toLocaleString('vi-VN'),
      status: 'frozen',
      isImmutable: true,
    }));

    this.snapshots.unshift(...newItems);
    this.notifyListeners();
    return { accepted: true, count: newItems.length };
  }
}

export const energyStore = new EnergyStore();
