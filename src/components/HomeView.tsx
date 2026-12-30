import { motion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  ChevronRight,
  Plus,
  Ruler,
  Scale,
  Sparkles,
  Target
} from 'lucide-react';
import type { AppTab, CheckIn, UserProfile } from '../types/domain';
import { GOAL_LABELS, MEASUREMENT_META } from '../types/domain';
import {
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

interface HomeViewProps {
  profile: UserProfile;
  checkinsAsc: CheckIn[];
  onOpenNewCheckIn: () => void;
  onEditCheckIn: (checkIn: CheckIn) => void;
  onNavigateTab: (tab: AppTab) => void;
}

export function HomeView({
  profile,
  checkinsAsc,
  onOpenNewCheckIn,
  onEditCheckIn,
  onNavigateTab
}: HomeViewProps) {
  const stats = computeProgressStats(
    checkinsAsc,
    profile.heightCm,
    profile.startWeightKg,
    profile.targetWeightKg
  );

  const units = profile.units;
  const weightUnit = units === 'imperial' ? 'lb' : 'kg';

  if (checkinsAsc.length === 0) {
    return (
      <div className="px-5 pt-2 pb-28 flex flex-col gap-5">
        <section
          className="rounded-3xl p-6 flex flex-col items-start gap-4"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)'
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
          >
            <Scale size={24} aria-hidden="true" />
          </div>

          <div>
            <h2 className="font-display font-extrabold" style={{ fontSize: 'var(--text-2xl)' }}>
              {profile.name ? `Hola, ${profile.name}` : 'Empezá tu registro'}
            </h2>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
              Cargá tu primer peso, medidas corporales y fotos de punto de partida para ver tus gráficos, comparar avances y recibir seguimiento personalizado.
            </p>
          </div>

          <button type="button" onClick={onOpenNewCheckIn} className="btn-primary w-full mt-1">
            <Plus size={18} aria-hidden="true" />
            <span>Crear primer registro</span>
          </button>
        </section>
      </div>
    );
  }

  const latest = stats.latest!;
  const recentDesc = [...checkinsAsc].reverse().slice(0, 5);
  const chartPoints = checkinsAsc.slice(-14).map((c) => ({
    date: c.date,
    label: formatShortDate(c.date),
    value: kgToDisplay(c.weightKg, units)
  }));

  const isPositiveChange =
    stats.totalChangeKg === null
      ? true
      : profile.goal === 'muscle_gain'
        ? stats.totalChangeKg >= 0
        : stats.totalChangeKg <= 0;

  return (
    <div className="px-5 pt-1 pb-28 flex flex-col gap-5">
      {/* Main Weight Hero Summary */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-3xl p-5"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          border: '1px solid var(--color-rule)'
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--color-ink-2)' }}>
              Peso actual · {formatShortDate(latest.date)}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className="font-display font-extrabold tnum"
                style={{
                  fontSize: 'var(--text-metric)',
                  lineHeight: 1.02,
                  letterSpacing: '-0.03em'
                }}
              >
                {kgToDisplay(latest.weightKg, units).toFixed(1)}
              </span>
              <span
                className="font-display font-bold text-xl"
                style={{ color: 'var(--color-accent)' }}
              >
                {weightUnit}
              </span>
            </div>
          </div>

          {stats.totalChangeKg !== null && Math.abs(stats.totalChangeKg) >= 0.05 && (
            <span
              className="px-3 py-1.5 rounded-full text-xs font-bold tnum shrink-0"
              style={{
                backgroundColor: isPositiveChange
                  ? 'var(--color-positive-soft)'
                  : 'var(--color-warning-soft)',
                color: isPositiveChange ? 'var(--color-positive)' : 'var(--color-warning)'
              }}
            >
              {formatWeightDelta(stats.totalChangeKg, units)}
            </span>
          )}
        </div>

        {/* Target progress bar */}
        {profile.targetWeightKg && stats.progressToTargetPct !== null && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span
                className="inline-flex items-center gap-1 font-medium"
                style={{ color: 'var(--color-ink-2)' }}
              >
                <Target size={13} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
                Meta: {formatWeight(profile.targetWeightKg, units)}
              </span>
              <span className="font-semibold tnum" style={{ color: 'var(--color-accent)' }}>
                {Math.round(stats.progressToTargetPct)}%
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-paper-3)' }}
            >
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.max(0.04, stats.progressToTargetPct / 100) }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full origin-left rounded-full"
                style={{ backgroundColor: 'var(--color-accent)' }}
              />
            </div>
          </div>
        )}

        {/* Secondary metrics */}
        <div
          className="grid grid-cols-3 gap-2 mt-4 pt-4"
          style={{ borderTop: '1px solid var(--color-rule)' }}
        >
          <div>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Media 7d
            </p>
            <p className="font-display font-bold text-base tnum mt-0.5">
              {stats.rollingAvg7dKg !== null ? formatWeight(stats.rollingAvg7dKg, units) : '—'}
            </p>
          </div>
          <div className="pl-2" style={{ borderLeft: '1px solid var(--color-rule)' }}>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Ritmo/sem
            </p>
            <p className="font-display font-bold text-base tnum mt-0.5">
              {stats.weeklyRateKg !== null ? formatWeightDelta(stats.weeklyRateKg, units) : '—'}
            </p>
          </div>
          <div className="pl-2" style={{ borderLeft: '1px solid var(--color-rule)' }}>
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Objetivo
            </p>
            <p className="font-semibold text-xs mt-1 truncate" style={{ color: 'var(--color-ink-2)' }}>
              {GOAL_LABELS[profile.goal]}
            </p>
          </div>
        </div>
      </motion.section>

      {/* Plateau alert */}
      {stats.plateauSuspected && (
        <button
          type="button"
          onClick={() => onNavigateTab('progress')}
          className="pressable w-full text-left rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer"
          style={{
            backgroundColor: 'var(--color-warning-soft)',
            border: '1px solid var(--color-warning)'
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle
              size={20}
              className="shrink-0 mt-0.5"
              style={{ color: 'var(--color-warning)' }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold" style={{ color: 'var(--color-warning)' }}>
                Posible estancamiento detectado
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink)' }}>
                {stats.plateauDetail} Tocá para ver el análisis completo.
              </p>
            </div>
          </div>
          <ChevronRight size={18} style={{ color: 'var(--color-warning)' }} aria-hidden="true" />
        </button>
      )}

      {/* Trend Chart Preview */}
      {chartPoints.length >= 2 && (
        <section
          className="rounded-3xl p-4"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)'
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display font-bold text-base">Curva de peso</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('progress')}
              className="pressable inline-flex items-center gap-1 text-xs font-semibold cursor-pointer bg-transparent border-0"
              style={{ color: 'var(--color-accent)' }}
            >
              <span>Ver análisis</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
          <SmoothChart
            points={chartPoints}
            unit={weightUnit}
            targetValue={
              profile.targetWeightKg ? kgToDisplay(profile.targetWeightKg, units) : undefined
            }
            height={165}
            ariaLabel="Evolución reciente del peso corporal"
          />
        </section>
      )}

      {/* Quick Measurements Snapshot */}
      <section>
        <div className="flex items-center justify-between mb-2.5 px-1">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Ruler size={17} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            <span>Medidas recientes</span>
          </h2>
          <button
            type="button"
            onClick={onOpenNewCheckIn}
            className="pressable text-xs font-semibold cursor-pointer bg-transparent border-0"
            style={{ color: 'var(--color-accent)' }}
          >
            Cargar medidas
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {MEASUREMENT_META.slice(0, 3).map((m) => {
            const data = getLatestMeasurement(checkinsAsc, m.key);
            return (
              <div
                key={m.key}
                className="rounded-2xl p-3"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  border: '1px solid var(--color-rule)'
                }}
              >
                <p className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
                  {m.shortLabel}
                </p>
                <p className="font-display font-bold text-base tnum mt-1">
                  {typeof data.current === 'number' ? formatLength(data.current, units) : '—'}
                </p>
                <p
                  className="text-xs tnum mt-0.5 font-medium"
                  style={{
                    color:
                      typeof data.delta === 'number' && Math.abs(data.delta) >= 0.1
                        ? 'var(--color-accent)'
                        : 'var(--color-muted)'
                  }}
                >
                  {typeof data.delta === 'number' ? formatLengthDelta(data.delta, units) : 'Sin delta'}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Coach Shortcut */}
      <button
        type="button"
        onClick={() => onNavigateTab('coach')}
        className="pressable w-full text-left rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          border: '1px solid var(--color-rule-strong)'
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-ink)' }}
          >
            <Sparkles size={19} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm">Consultar con tu Coach</p>
            <p className="text-xs truncate mt-0.5" style={{ color: 'var(--color-ink-2)' }}>
              Preguntale sobre tu progreso, fotos o próximos ajustes
            </p>
          </div>
        </div>
        <ChevronRight size={18} style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
      </button>

      {/* Activity Timeline */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="font-display font-bold text-base">Historial reciente</h2>
          <span className="text-xs tnum" style={{ color: 'var(--color-muted)' }}>
            {checkinsAsc.length} {checkinsAsc.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        <div className="relative pl-5 flex flex-col gap-2.5">
          <div
            className="absolute left-[7px] top-3 bottom-3 w-[2px]"
            style={{ backgroundColor: 'var(--color-rule-strong)' }}
            aria-hidden="true"
          />

          {recentDesc.map((entry, idx) => {
            const photosCount = [entry.photos.front, entry.photos.side, entry.photos.back].filter(
              Boolean
            ).length;
            const waist = entry.measurements.waist;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onEditCheckIn(entry)}
                className="pressable relative w-full text-left rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  border: '1px solid var(--color-rule)'
                }}
              >
                <span
                  className="absolute -left-[18px] w-3 h-3 rounded-full border-2"
                  style={{
                    backgroundColor: idx === 0 ? 'var(--color-accent)' : 'var(--color-paper)',
                    borderColor: idx === 0 ? 'var(--color-accent)' : 'var(--color-rule-strong)'
                  }}
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display font-bold text-base tnum">
                      {formatWeight(entry.weightKg, units)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                      {formatShortDate(entry.date)}
                    </span>
                  </div>
                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs"
                    style={{ color: 'var(--color-ink-2)' }}
                  >
                    {typeof waist === 'number' && (
                      <span className="tnum">Cintura {formatLength(waist, units)}</span>
                    )}
                    {photosCount > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Camera size={12} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
                        {photosCount} {photosCount === 1 ? 'foto' : 'fotos'}
                      </span>
                    )}
                    {entry.notes && (
                      <span className="truncate max-w-[180px]" style={{ color: 'var(--color-muted)' }}>
                        {entry.notes}
                      </span>
                    )}
                  </div>
                </div>

                <ChevronRight
                  size={17}
                  className="shrink-0"
                  style={{ color: 'var(--color-muted)' }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
