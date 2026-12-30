import type { BodyMeasurements, CheckIn, UnitSystem } from '../types/domain';

export function kgToDisplay(kg: number, units: UnitSystem): number {
  return units === 'imperial' ? kg * 2.20462 : kg;
}

export function displayToKg(value: number, units: UnitSystem): number {
  return units === 'imperial' ? value / 2.20462 : value;
}

export function cmToDisplay(cm: number, units: UnitSystem): number {
  return units === 'imperial' ? cm / 2.54 : cm;
}

export function displayToCm(value: number, units: UnitSystem): number {
  return units === 'imperial' ? value * 2.54 : value;
}

export function formatWeight(kg: number, units: UnitSystem): string {
  const val = kgToDisplay(kg, units);
  return `${val.toFixed(1)}\u00A0${units === 'imperial' ? 'lb' : 'kg'}`;
}

export function formatWeightDelta(deltaKg: number, units: UnitSystem): string {
  const val = kgToDisplay(deltaKg, units);
  const sign = val > 0.05 ? '+' : '';
  return `${sign}${val.toFixed(1)}\u00A0${units === 'imperial' ? 'lb' : 'kg'}`;
}

export function formatLength(cm: number, units: UnitSystem): string {
  const val = cmToDisplay(cm, units);
  return `${val.toFixed(1)}\u00A0${units === 'imperial' ? 'in' : 'cm'}`;
}

export function formatLengthDelta(deltaCm: number, units: UnitSystem): string {
  const val = cmToDisplay(deltaCm, units);
  const sign = val > 0.05 ? '+' : '';
  return `${sign}${val.toFixed(1)}\u00A0${units === 'imperial' ? 'in' : 'cm'}`;
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short'
  }).format(date);
}

export function formatFullDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface ProgressStats {
  latest?: CheckIn;
  first?: CheckIn;
  totalChangeKg: number | null;
  weeklyRateKg: number | null;
  rollingAvg7dKg: number | null;
  bmi: number | null;
  progressToTargetPct: number | null;
  remainingKg: number | null;
  waistChangeCm: number | null;
  streakDays: number;
  plateauSuspected: boolean;
  plateauDetail: string | null;
}

function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(`${aIso}T00:00:00`).getTime();
  const b = new Date(`${bIso}T00:00:00`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function computeProgressStats(
  checkinsAsc: CheckIn[],
  heightCm?: number,
  startWeightKg?: number,
  targetWeightKg?: number
): ProgressStats {
  if (checkinsAsc.length === 0) {
    return {
      totalChangeKg: null,
      weeklyRateKg: null,
      rollingAvg7dKg: null,
      bmi: null,
      progressToTargetPct: null,
      remainingKg: null,
      waistChangeCm: null,
      streakDays: 0,
      plateauSuspected: false,
      plateauDetail: null
    };
  }

  const first = checkinsAsc[0];
  const latest = checkinsAsc[checkinsAsc.length - 1];
  const baseStart = startWeightKg ?? first.weightKg;
  const totalChangeKg = latest.weightKg - baseStart;

  // 7-day rolling average around latest date
  const recent7 = checkinsAsc.filter((c) => daysBetween(c.date, latest.date) <= 7);
  const rollingAvg7dKg =
    recent7.reduce((acc, item) => acc + item.weightKg, 0) / Math.max(1, recent7.length);

  // Weekly rate over last 14-28 days (or full span if shorter)
  let weeklyRateKg: number | null = null;
  const totalDays = Math.max(0, daysBetween(first.date, latest.date));
  if (checkinsAsc.length >= 2 && totalDays >= 3) {
    const windowAnchor =
      checkinsAsc.find((c) => daysBetween(c.date, latest.date) <= 21) ?? first;
    const spanDays = daysBetween(windowAnchor.date, latest.date);
    if (spanDays >= 3) {
      weeklyRateKg = ((latest.weightKg - windowAnchor.weightKg) / spanDays) * 7;
    }
  }

  // BMI
  const bmi =
    heightCm && heightCm > 100
      ? latest.weightKg / ((heightCm / 100) * (heightCm / 100))
      : null;

  // Target progress
  let progressToTargetPct: number | null = null;
  let remainingKg: number | null = null;
  if (targetWeightKg && targetWeightKg > 0) {
    remainingKg = latest.weightKg - targetWeightKg;
    const needed = baseStart - targetWeightKg;
    if (Math.abs(needed) >= 0.2) {
      const done = baseStart - latest.weightKg;
      progressToTargetPct = Math.max(0, Math.min(100, (done / needed) * 100));
    } else {
      progressToTargetPct = 100;
    }
  }

  // Waist delta
  const withWaist = checkinsAsc.filter((c) => typeof c.measurements.waist === 'number');
  const waistChangeCm =
    withWaist.length >= 2
      ? (withWaist[withWaist.length - 1].measurements.waist ?? 0) -
        (withWaist[0].measurements.waist ?? 0)
      : null;

  // Weekly consistency streak (how many consecutive weeks have >=1 check-in)
  let streakDays = checkinsAsc.length;
  if (checkinsAsc.length >= 2) {
    const span = Math.max(1, daysBetween(first.date, latest.date) + 1);
    streakDays = span;
  }

  // Plateau detection: >= 3 entries spanning >= 14 days with net variation < 0.35 kg
  let plateauSuspected = false;
  let plateauDetail: string | null = null;
  const last14 = checkinsAsc.filter((c) => daysBetween(c.date, latest.date) <= 16);
  if (last14.length >= 3) {
    const span = daysBetween(last14[0].date, latest.date);
    const weights = last14.map((c) => c.weightKg);
    const range = Math.max(...weights) - Math.min(...weights);
    const net = Math.abs(latest.weightKg - last14[0].weightKg);
    if (span >= 12 && net < 0.35 && range < 0.9) {
      plateauSuspected = true;
      plateauDetail = `Peso estable (±${(range / 2).toFixed(1)} kg) en los últimos ${span} días.`;
    }
  }

  return {
    latest,
    first,
    totalChangeKg,
    weeklyRateKg,
    rollingAvg7dKg,
    bmi,
    progressToTargetPct,
    remainingKg,
    waistChangeCm,
    streakDays,
    plateauSuspected,
    plateauDetail
  };
}

export function getLatestMeasurement(
  checkinsAsc: CheckIn[],
  key: keyof BodyMeasurements
): { current?: number; previous?: number; delta?: number } {
  const filtered = checkinsAsc.filter((c) => typeof c.measurements[key] === 'number');
  if (filtered.length === 0) return {};
  const current = filtered[filtered.length - 1].measurements[key]!;
  if (filtered.length === 1) return { current };
  const previous = filtered[0].measurements[key]!;
  return { current, previous, delta: current - previous };
}
