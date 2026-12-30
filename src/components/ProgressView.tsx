import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingDown
} from 'lucide-react';
import type {
  AIReport,
  BodyMeasurements,
  CheckIn,
  TrendInsightPayload,
  UserProfile
} from '../types/domain';
import { MEASUREMENT_META } from '../types/domain';
import {
  cmToDisplay,
  computeProgressStats,
  formatLength,
  formatLengthDelta,
  formatShortDate,
  formatWeight,
  formatWeightDelta,
  getLatestMeasurement,
  kgToDisplay
} from '../services/analytics';
import { SmoothChart } from './SmoothChart';

interface ProgressViewProps {
  profile: UserProfile;
  checkinsAsc: CheckIn[];
  latestTrendReport?: AIReport;
  onAnalyzeTrends: () => Promise<void>;
  onOpenNewCheckIn: () => void;
}

type RangeKey = '30d' | '90d' | '180d' | 'all';
type MetricKey = 'weight' | keyof BodyMeasurements;

const RANGES: Array<{ key: RangeKey; label: string; days: number | null }> = [
  { key: '30d', label: '30D', days: 30 },
  { key: '90d', label: '90D', days: 90 },
  { key: '180d', label: '6M', days: 180 },
  { key: 'all', label: 'Todo', days: null }
];

const STATUS_BADGES: Record<
  TrendInsightPayload['status'],
  { label: string; bg: string; fg: string }
> = {
  on_track: {
    label: 'Buen ritmo',
    bg: 'var(--color-positive-soft)',
    fg: 'var(--color-positive)'
  },
  plateau: {
    label: 'Meseta detectada',
    bg: 'var(--color-warning-soft)',
    fg: 'var(--color-warning)'
  },
  too_fast: {
    label: 'Ritmo acelerado',
    bg: 'var(--color-warning-soft)',
    fg: 'var(--color-warning)'
  },
  adjust_needed: {
    label: 'Ajuste sugerido',
    bg: 'var(--color-accent-soft)',
    fg: 'var(--color-accent)'
  }
};

export function ProgressView({
  profile,
  checkinsAsc,
  latestTrendReport,
  onAnalyzeTrends,
  onOpenNewCheckIn
}: ProgressViewProps) {
  const [range, setRange] = useState<RangeKey>('90d');
  const [metric, setMetric] = useState<MetricKey>('weight');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const units = profile.units;
  const weightUnit = units === 'imperial' ? 'lb' : 'kg';
  const lengthUnit = units === 'imperial' ? 'in' : 'cm';

  const filteredCheckins = useMemo(() => {
    const selectedRange = RANGES.find((r) => r.key === range);
    if (!selectedRange?.days || checkinsAsc.length === 0) return checkinsAsc;
    const latestDate = new Date(`${checkinsAsc[checkinsAsc.length - 1].date}T00:00:00`).getTime();
    const cutoff = latestDate - selectedRange.days * 24 * 60 * 60 * 1000;
    return checkinsAsc.filter((c) => new Date(`${c.date}T00:00:00`).getTime() >= cutoff);
  }, [checkinsAsc, range]);

  const chartPoints = useMemo(() => {
    if (metric === 'weight') {
      return filteredCheckins.map((c) => ({
        date: c.date,
        label: formatShortDate(c.date),
        value: kgToDisplay(c.weightKg, units)
      }));
    }
    return filteredCheckins
      .filter((c) => typeof c.measurements[metric] === 'number')
      .map((c) => ({
        date: c.date,
        label: formatShortDate(c.date),
        value: cmToDisplay(c.measurements[metric]!, units)
      }));
  }, [filteredCheckins, metric, units]);

  const stats = useMemo(
    () =>
      computeProgressStats(
        checkinsAsc,
        profile.heightCm,
        profile.startWeightKg,
        profile.targetWeightKg
      ),
    [checkinsAsc, profile.heightCm, profile.startWeightKg, profile.targetWeightKg]
  );

  const handleAnalyze = async () => {
    setError(null);
    setAnalyzing(true);
    try {
      await onAnalyzeTrends();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar el análisis.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (checkinsAsc.length === 0) {
    return (
      <div className="px-5 pt-2 pb-28">
        <div
          className="rounded-3xl p-6 text-center flex flex-col items-center gap-3"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)'
          }}
        >
          <TrendingDown size={30} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
          <h2 className="font-display font-bold text-xl">Sin curva de progreso aún</h2>
          <p className="text-sm max-w-[30ch]" style={{ color: 'var(--color-ink-2)' }}>
            Cargá al menos dos registros de peso o medidas para ver tendencias, ritmo semanal y detección de estancamientos.
          </p>
          <button type="button" onClick={onOpenNewCheckIn} className="btn-primary mt-1">
            <Plus size={18} aria-hidden="true" />
            <span>Registrar ahora</span>
          </button>
        </div>
      </div>
    );
  }

  const metricLabel =
    metric === 'weight'
      ? 'Peso'
      : MEASUREMENT_META.find((m) => m.key === metric)?.label ?? 'Medida';

  const trend = latestTrendReport?.trendData;

  return (
    <div className="px-5 pt-1 pb-28 flex flex-col gap-5">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { key: 'weight' as const, label: 'Peso' },
            ...MEASUREMENT_META.map((m) => ({ key: m.key, label: m.label }))
          ]
        ).map((item) => {
          const active = metric === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setMetric(item.key)}
              className="pressable shrink-0 min-h-[36px] px-4 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--color-accent)' : 'var(--color-paper-2)',
                color: active ? 'var(--color-accent-ink)' : 'var(--color-ink-2)',
                border: `1px solid ${active ? 'var(--color-accent)' : 'var(--color-rule)'}`
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <section
        className="rounded-3xl p-4"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          border: '1px solid var(--color-rule)'
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display font-bold text-base">{metricLabel}</h2>
          <div
            className="inline-flex items-center p-0.5 rounded-full"
            style={{ backgroundColor: 'var(--color-paper-3)' }}
            role="tablist"
            aria-label="Rango temporal"
          >
            {RANGES.map((r) => {
              const active = range === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(r.key)}
                  className="pressable px-2.5 min-h-[28px] rounded-full text-xs font-semibold cursor-pointer border-0"
                  style={{
                    backgroundColor: active ? 'var(--color-accent)' : 'transparent',
                    color: active ? 'var(--color-accent-ink)' : 'var(--color-ink-2)'
                  }}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {chartPoints.length >= 2 ? (
          <SmoothChart
            points={chartPoints}
            unit={metric === 'weight' ? weightUnit : lengthUnit}
            targetValue={
              metric === 'weight' && profile.targetWeightKg
                ? kgToDisplay(profile.targetWeightKg, units)
                : undefined
            }
            height={195}
            ariaLabel={`Gráfico de evolución de ${metricLabel}`}
          />
        ) : (
          <div className="py-10 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--color-ink-2)' }}>
              Necesitás al menos 2 registros con {metricLabel.toLowerCase()} en este rango.
            </p>
          </div>
        )}

        {(() => {
          if (metric === 'weight') {
            return (
              <div
                className="grid grid-cols-3 gap-2 mt-4 pt-3.5"
                style={{ borderTop: '1px solid var(--color-rule)' }}
              >
                <div>
                  <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    Cambio total
                  </p>
                  <p className="font-display font-bold text-sm tnum mt-0.5">
                    {stats.totalChangeKg !== null ? formatWeightDelta(stats.totalChangeKg, units) : '—'}
                  </p>
                </div>
                <div className="pl-2" style={{ borderLeft: '1px solid var(--color-rule)' }}>
                  <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    Ritmo semanal
                  </p>
                  <p className="font-display font-bold text-sm tnum mt-0.5">
                    {stats.weeklyRateKg !== null ? formatWeightDelta(stats.weeklyRateKg, units) : '—'}
                  </p>
                </div>
                <div className="pl-2" style={{ borderLeft: '1px solid var(--color-rule)' }}>
                  <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    IMC
                  </p>
                  <p className="font-display font-bold text-sm tnum mt-0.5">
                    {stats.bmi !== null ? stats.bmi.toFixed(1) : '—'}
                  </p>
                </div>
              </div>
            );
          }

          const mStats = getLatestMeasurement(checkinsAsc, metric);
          return (
            <div
              className="grid grid-cols-3 gap-2 mt-4 pt-3.5"
              style={{ borderTop: '1px solid var(--color-rule)' }}
            >
              <div>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  Actual
                </p>
                <p className="font-display font-bold text-sm tnum mt-0.5">
                  {typeof mStats.current === 'number' ? formatLength(mStats.current, units) : '—'}
                </p>
              </div>
              <div className="pl-2" style={{ borderLeft: '1px solid var(--color-rule)' }}>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  Inicio
                </p>
                <p className="font-display font-bold text-sm tnum mt-0.5">
                  {typeof mStats.previous === 'number' ? formatLength(mStats.previous, units) : '—'}
                </p>
              </div>
              <div className="pl-2" style={{ borderLeft: '1px solid var(--color-rule)' }}>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  Cambio total
                </p>
                <p
                  className="font-display font-bold text-sm tnum mt-0.5"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {typeof mStats.delta === 'number' ? formatLengthDelta(mStats.delta, units) : '—'}
                </p>
              </div>
            </div>
          );
        })()}
      </section>

      {/* Smart Trend Summary */}
      <section
        className="rounded-3xl p-5 flex flex-col gap-4"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          border: '1px solid var(--color-rule-strong)'
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-ink)' }}
            >
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">Resumen inteligente</h2>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                Peso, medidas y detección de estancamientos
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={analyzing || checkinsAsc.length < 2}
            onClick={() => void handleAnalyze()}
            className="btn-secondary min-h-[36px] px-3.5 text-xs shrink-0"
            style={{
              backgroundColor: 'var(--color-paper-3)',
              color: 'var(--color-accent)',
              borderColor: 'var(--color-rule-strong)'
            }}
          >
            {analyzing ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span>{analyzing ? 'Analizando…' : trend ? 'Actualizar' : 'Analizar'}</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-xl text-xs font-medium"
            style={{
              backgroundColor: 'var(--color-danger-soft)',
              color: 'var(--color-danger)',
              border: '1px solid var(--color-danger)'
            }}
          >
            {error}
          </div>
        )}

        {analyzing && (
          <div className="flex flex-col gap-2.5 py-2">
            <div className="skeleton h-5 w-3/4" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
          </div>
        )}

        {!analyzing && trend ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-1 rounded-full text-xs font-bold"
                style={{
                  backgroundColor: STATUS_BADGES[trend.status].bg,
                  color: STATUS_BADGES[trend.status].fg
                }}
              >
                {STATUS_BADGES[trend.status].label}
              </span>
              {latestTrendReport && (
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  Generado el {new Date(latestTrendReport.createdAt).toLocaleDateString('es-AR')}
                </span>
              )}
            </div>

            <div>
              <h3 className="font-display font-bold text-lg">{trend.headline}</h3>
              <p className="text-sm mt-1" style={{ color: 'var(--color-ink-2)' }}>
                {trend.summary}
              </p>
            </div>

            {trend.plateauDetected && trend.plateauReason && (
              <div
                className="p-3 rounded-2xl flex items-start gap-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--color-warning-soft)',
                  color: 'var(--color-ink)'
                }}
              >
                <AlertTriangle
                  size={16}
                  className="shrink-0 mt-0.5"
                  style={{ color: 'var(--color-warning)' }}
                  aria-hidden="true"
                />
                <span>{trend.plateauReason}</span>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>
                Hallazgos clave
              </p>
              <ul className="m-0 pl-0 list-none flex flex-col gap-1.5">
                {trend.highlights.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <CheckCircle2
                      size={15}
                      className="shrink-0 mt-1"
                      style={{ color: 'var(--color-accent)' }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className="pt-3 flex flex-col gap-1.5"
              style={{ borderTop: '1px solid var(--color-rule)' }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>
                Plan para los próximos 7 a 14 días
              </p>
              <ol
                className="m-0 pl-5 flex flex-col gap-1.5 text-sm"
                style={{ color: 'var(--color-ink-2)' }}
              >
                {trend.actionPlan.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </motion.div>
        ) : (
          !analyzing && (
            <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
              {checkinsAsc.length < 2
                ? 'Sumá un segundo registro para habilitar el diagnóstico de tendencia.'
                : 'Tocá “Analizar” para evaluar tu ritmo de descenso, cambios en cintura y si existe estancamiento.'}
            </p>
          )
        )}
      </section>

      <section>
        <h2 className="font-display font-bold text-base mb-2.5 px-1">Tabla de medidas corporales</h2>
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--color-rule-strong)' }}>
                <th
                  className="text-left py-2.5 font-medium whitespace-nowrap"
                  style={{ color: 'var(--color-muted)' }}
                >
                  Zona
                </th>
                <th
                  className="text-right py-2.5 font-medium whitespace-nowrap"
                  style={{ color: 'var(--color-muted)' }}
                >
                  Actual
                </th>
                <th
                  className="text-right py-2.5 font-medium whitespace-nowrap"
                  style={{ color: 'var(--color-muted)' }}
                >
                  Cambio
                </th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid var(--color-rule)' }}>
                <td className="py-3 font-semibold">Peso corporal</td>
                <td className="py-3 text-right font-semibold tnum">
                  {stats.latest ? formatWeight(stats.latest.weightKg, units) : '—'}
                </td>
                <td
                  className="py-3 text-right font-semibold tnum"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {stats.totalChangeKg !== null
                    ? formatWeightDelta(stats.totalChangeKg, units)
                    : '—'}
                </td>
              </tr>
              {MEASUREMENT_META.map((m) => {
                const row = getLatestMeasurement(checkinsAsc, m.key);
                return (
                  <tr key={m.key} style={{ borderBottom: '1px solid var(--color-rule)' }}>
                    <td className="py-3 font-medium" style={{ color: 'var(--color-ink-2)' }}>
                      {m.label}
                    </td>
                    <td className="py-3 text-right font-semibold tnum">
                      {typeof row.current === 'number' ? formatLength(row.current, units) : '—'}
                    </td>
                    <td
                      className="py-3 text-right font-semibold tnum"
                      style={{
                        color:
                          typeof row.delta === 'number' && Math.abs(row.delta) >= 0.1
                            ? 'var(--color-accent)'
                            : 'var(--color-muted)'
                      }}
                    >
                      {typeof row.delta === 'number' ? formatLengthDelta(row.delta, units) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
