import type { RealtimeEvent } from '@hkdn/contracts';

export interface DailyConsumption {
  dayLabel: string;
  displayLabel: string;
  kwh: number;
  costVnd: number;
  isToday?: boolean;
  isPeak?: boolean;
}

export interface MonthlyConsumption {
  monthLabel: string;
  kwh: number;
  costVnd: number;
  isCurrent?: boolean;
}

export interface TariffTier {
  tierNumber: number;
  name: string;
  rangeKwh: string;
  rateVnd: number;
  isCurrent: boolean;
}

export interface ResidentEnergyState {
  roomCode: string;
  residentName: string;
  facilityName: string;
  meterCode: string;
  currentPowerW: number;
  todayKwh: number;
  todayCostVnd: number;
  monthKwh: number;
  monthProjectedCostVnd: number;
  tariffTiers: TariffTier[];
  currentTierNumber: number;
  totalTiers: number;
  kwhRemainingToNextTier: number;
  nextTierRateVnd: number;
  isOnline: boolean;
  lastUpdatedTime: string;
  dailyHistory: DailyConsumption[];
  monthlyHistory: MonthlyConsumption[];
  sevenDayTotalKwh: number;
  sevenDayAverageKwh: number;
  sevenDayTrendPercent: number;
}

const initialResidentEnergy: ResidentEnergyState = {
  roomCode: 'P.402',
  residentName: 'Nguyễn Bảo Trâm',
  facilityName: 'Landmark 1',
  meterCode: 'MTR-E-402',
  currentPowerW: 850,
  todayKwh: 6.4,
  todayCostVnd: 22400,
  monthKwh: 142.0,
  monthProjectedCostVnd: 497000,
  tariffTiers: [
    { tierNumber: 1, name: 'Bậc 1 (0-50)', rangeKwh: '0-50 kWh', rateVnd: 1800, isCurrent: false },
    { tierNumber: 2, name: 'Bậc 2 (51-100)', rangeKwh: '51-100 kWh', rateVnd: 2100, isCurrent: false },
    { tierNumber: 3, name: 'Bậc 3 (101-200)', rangeKwh: '101-200 kWh', rateVnd: 2600, isCurrent: true },
    { tierNumber: 4, name: 'Bậc 4 (201-300)', rangeKwh: '201-300 kWh', rateVnd: 3100, isCurrent: false },
  ],
  currentTierNumber: 3,
  totalTiers: 6,
  kwhRemainingToNextTier: 58,
  nextTierRateVnd: 3100,
  isOnline: true,
  lastUpdatedTime: '09:42:15',
  dailyHistory: [
    { dayLabel: 'T2', displayLabel: 'T2', kwh: 5.2, costVnd: 18200 },
    { dayLabel: 'T3', displayLabel: 'T3', kwh: 6.1, costVnd: 21350 },
    { dayLabel: 'T4', displayLabel: 'T4', kwh: 7.8, costVnd: 27300 },
    { dayLabel: 'T5', displayLabel: 'T5', kwh: 6.4, costVnd: 22400 },
    { dayLabel: 'T6', displayLabel: 'T6', kwh: 5.9, costVnd: 20650 },
    { dayLabel: 'T7', displayLabel: 'T7', kwh: 8.2, costVnd: 28700, isPeak: true },
    { dayLabel: 'CN', displayLabel: 'H.nay', kwh: 6.4, costVnd: 22400, isToday: true },
  ],
  monthlyHistory: [
    { monthLabel: 'T7', kwh: 165.0, costVnd: 560000 },
    { monthLabel: 'T8', kwh: 152.0, costVnd: 520000 },
    { monthLabel: 'T9', kwh: 142.0, costVnd: 497000 },
    { monthLabel: 'T10', kwh: 62.5, costVnd: 210000, isCurrent: true },
  ],
  sevenDayTotalKwh: 46.0,
  sevenDayAverageKwh: 6.0,
  sevenDayTrendPercent: -4,
};

class ResidentEnergyStore {
  private state: ResidentEnergyState = { ...initialResidentEnergy };
  private listeners: Set<() => void> = new Set();
  private timer: NodeJS.Timeout | null = null;
  private baseWatts = 850;

  constructor() {
    if (typeof window !== 'undefined') {
      this.startRealtimeSimulation();
    }
  }

  private startRealtimeSimulation() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this.state.isOnline) return;

      // Small fluctuation within +/- 12 Watts matching Stitch code.html
      const delta = Math.floor(Math.random() * 25) - 12;
      const current = Math.max(820, Math.min(880, this.baseWatts + delta));
      this.state.currentPowerW = current;

      const now = new Date();
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      const s = String(now.getSeconds()).padStart(2, '0');
      this.state.lastUpdatedTime = `${h}:${m}:${s}`;

      this.notify();
    }, 4000);
  }

  public getState(): ResidentEnergyState {
    return { ...this.state };
  }

  public toggleOnline() {
    this.state.isOnline = !this.state.isOnline;
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const residentEnergyStore = new ResidentEnergyStore();
