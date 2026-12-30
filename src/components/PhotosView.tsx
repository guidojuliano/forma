import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  Columns2,
  Grid2X2,
  Loader2,
  Plus,
  Sparkles
} from 'lucide-react';
import type { AIReport, CheckIn, PhotoAngle, UserProfile } from '../types/domain';
import { PHOTO_ANGLES } from '../types/domain';
import { formatShortDate, formatWeight, formatWeightDelta } from '../services/analytics';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface PhotosViewProps {
  profile: UserProfile;
  checkinsAsc: CheckIn[];
  latestPhotoReport?: AIReport;
  onAnalyzePhotos: (beforeId: number, afterId?: number, angle?: PhotoAngle) => Promise<void>;
  onOpenNewCheckIn: () => void;
  onEditCheckIn: (checkIn: CheckIn) => void;
}

function GalleryPhotoCard({
  checkIn,
  url,
  units,
  onSelect
}: {
  checkIn: CheckIn;
  url: string;
  units: UserProfile['units'];
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="pressable group relative rounded-2xl overflow-hidden text-left cursor-pointer border-0 p-0"
      style={{
        backgroundColor: 'var(--color-paper-2)',
        border: '1px solid var(--color-rule)'
      }}
    >
      <div className="aspect-[3/4] w-full overflow-hidden">
        <img
          src={url}
          alt={`Progreso del ${formatShortDate(checkIn.date)}`}
          width={300}
          height={400}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="p-2.5 flex items-baseline justify-between gap-2">
        <span className="font-display font-bold text-sm tnum">
          {formatWeight(checkIn.weightKg, units)}
        </span>
        <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
          {formatShortDate(checkIn.date)}
        </span>
      </div>
    </button>
  );
}

export function PhotosView({
  profile,
  checkinsAsc,
  latestPhotoReport,
  onAnalyzePhotos,
  onOpenNewCheckIn,
  onEditCheckIn
}: PhotosViewProps) {
  const [angle, setAngle] = useState<PhotoAngle>('front');
  const [mode, setMode] = useState<'compare' | 'gallery'>('compare');
  const [beforeId, setBeforeId] = useState<number | null>(null);
  const [afterId, setAfterId] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const units = profile.units;

  const checkinsWithAngle = useMemo(
    () => checkinsAsc.filter((c) => Boolean(c.photos[angle])),
    [checkinsAsc, angle]
  );

  const anyPhotoCheckins = useMemo(
    () => checkinsAsc.filter((c) => Boolean(c.photos.front || c.photos.side || c.photos.back)),
    [checkinsAsc]
  );

  useEffect(() => {
    if (checkinsWithAngle.length >= 2) {
      setBeforeId((prev) =>
        prev && checkinsWithAngle.some((c) => c.id === prev) ? prev : checkinsWithAngle[0].id
      );
      setAfterId((prev) =>
        prev && checkinsWithAngle.some((c) => c.id === prev)
          ? prev
          : checkinsWithAngle[checkinsWithAngle.length - 1].id
      );
    } else {
      setBeforeId(checkinsWithAngle[0]?.id ?? null);
      setAfterId(null);
    }
  }, [checkinsWithAngle]);

  const beforeCheckIn = useMemo(
    () => checkinsWithAngle.find((c) => c.id === beforeId) ?? checkinsWithAngle[0],
    [checkinsWithAngle, beforeId]
  );

  const afterCheckIn = useMemo(
    () =>
      checkinsWithAngle.find((c) => c.id === afterId) ??
      (checkinsWithAngle.length >= 2 ? checkinsWithAngle[checkinsWithAngle.length - 1] : undefined),
    [checkinsWithAngle, afterId]
  );

  const handleAnalyze = async () => {
    if (!beforeCheckIn) return;
    setError(null);
    setAnalyzing(true);
    try {
      const isComparison = Boolean(afterCheckIn && afterCheckIn.id !== beforeCheckIn.id);
      await onAnalyzePhotos(beforeCheckIn.id, isComparison ? afterCheckIn!.id : undefined, angle);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron analizar las fotos.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (anyPhotoCheckins.length === 0) {
    return (
      <div className="px-5 pt-2 pb-28">
        <div
          className="rounded-3xl p-6 text-center flex flex-col items-center gap-3"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)'
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}
          >
            <Camera size={28} aria-hidden="true" />
          </div>
          <h2 className="font-display font-bold text-xl">Tu línea visual empieza hoy</h2>
          <p className="text-sm max-w-[32ch]" style={{ color: 'var(--color-ink-2)' }}>
            Cargá fotos de frente, perfil o espalda en tu registro para comparar tu antes y después y recibir análisis visual.
          </p>
          <button type="button" onClick={onOpenNewCheckIn} className="btn-primary mt-1">
            <Plus size={18} aria-hidden="true" />
            <span>Subir primeras fotos</span>
          </button>
        </div>
      </div>
    );
  }

  const photoReport = latestPhotoReport?.photoData;
  const canCompareTwo = Boolean(beforeCheckIn && afterCheckIn && beforeCheckIn.id !== afterCheckIn.id);

  return (
    <div className="px-5 pt-1 pb-28 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex items-center p-1 rounded-full"
          style={{ backgroundColor: 'var(--color-paper-2)', border: '1px solid var(--color-rule)' }}
          role="tablist"
          aria-label="Ángulo de foto"
        >
          {PHOTO_ANGLES.map((a) => {
            const active = angle === a.key;
            return (
              <button
                key={a.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAngle(a.key)}
                className="pressable px-3.5 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer border-0"
                style={{
                  backgroundColor: active ? 'var(--color-accent)' : 'transparent',
                  color: active ? 'var(--color-accent-ink)' : 'var(--color-ink-2)'
                }}
              >
                {a.label}
              </button>
            );
          })}
        </div>

        <div
          className="inline-flex items-center p-1 rounded-full"
          style={{ backgroundColor: 'var(--color-paper-2)', border: '1px solid var(--color-rule)' }}
        >
          <button
            type="button"
            onClick={() => setMode('compare')}
            aria-label="Modo comparador Antes y Después"
            className="pressable w-9 h-8 rounded-full flex items-center justify-center cursor-pointer border-0"
            style={{
              backgroundColor: mode === 'compare' ? 'var(--color-paper-4)' : 'transparent',
              color: mode === 'compare' ? 'var(--color-accent)' : 'var(--color-muted)'
            }}
          >
            <Columns2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMode('gallery')}
            aria-label="Modo galería cronológica"
            className="pressable w-9 h-8 rounded-full flex items-center justify-center cursor-pointer border-0"
            style={{
              backgroundColor: mode === 'gallery' ? 'var(--color-paper-4)' : 'transparent',
              color: mode === 'gallery' ? 'var(--color-accent)' : 'var(--color-muted)'
            }}
          >
            <Grid2X2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {checkinsWithAngle.length === 0 ? (
        <div
          className="rounded-3xl p-6 text-center flex flex-col items-center gap-3"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)'
          }}
        >
          <p className="text-sm font-semibold">
            Todavía no tenés fotos de {PHOTO_ANGLES.find((p) => p.key === angle)?.label.toLowerCase()}.
          </p>
          <button type="button" onClick={onOpenNewCheckIn} className="btn-secondary">
            <Camera size={16} aria-hidden="true" />
            <span>Agregar foto ahora</span>
          </button>
        </div>
      ) : mode === 'compare' ? (
        <>
          {canCompareTwo && beforeCheckIn && afterCheckIn ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="cmp-before"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    Fecha Antes
                  </label>
                  <select
                    id="cmp-before"
                    value={beforeCheckIn.id}
                    onChange={(e) => setBeforeId(Number(e.target.value))}
                    className="field-input py-2 text-xs font-semibold"
                  >
                    {checkinsWithAngle.map((c) => (
                      <option key={c.id} value={c.id}>
                        {formatShortDate(c.date)} — {formatWeight(c.weightKg, units)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="cmp-after"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    Fecha Después
                  </label>
                  <select
                    id="cmp-after"
                    value={afterCheckIn.id}
                    onChange={(e) => setAfterId(Number(e.target.value))}
                    className="field-input py-2 text-xs font-semibold"
                  >
                    {checkinsWithAngle.map((c) => (
                      <option key={c.id} value={c.id}>
                        {formatShortDate(c.date)} — {formatWeight(c.weightKg, units)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <BeforeAfterSlider
                beforeUrl={beforeCheckIn.photos[angle]!}
                afterUrl={afterCheckIn.photos[angle]!}
                beforeLabel={formatShortDate(beforeCheckIn.date)}
                afterLabel={formatShortDate(afterCheckIn.date)}
                beforeMeta={formatWeight(beforeCheckIn.weightKg, units)}
                afterMeta={formatWeight(afterCheckIn.weightKg, units)}
              />

              <div
                className="rounded-2xl px-4 py-3 flex items-center justify-between text-sm"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  border: '1px solid var(--color-rule)'
                }}
              >
                <span style={{ color: 'var(--color-ink-2)' }}>Diferencia de peso</span>
                <span
                  className="font-display font-extrabold tnum"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {formatWeightDelta(afterCheckIn.weightKg - beforeCheckIn.weightKg, units)}
                </span>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-3">
              {beforeCheckIn && beforeCheckIn.photos[angle] && (
                <GalleryPhotoCard
                  checkIn={beforeCheckIn}
                  url={beforeCheckIn.photos[angle]!}
                  units={units}
                  onSelect={() => onEditCheckIn(beforeCheckIn)}
                />
              )}
              <p className="text-xs text-center" style={{ color: 'var(--color-muted)' }}>
                Subí una segunda fecha con foto de {PHOTO_ANGLES.find((p) => p.key === angle)?.label.toLowerCase()} para activar el deslizador Antes vs. Después.
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={analyzing}
            onClick={() => void handleAnalyze()}
            className="btn-primary w-full"
          >
            {analyzing ? (
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles size={18} aria-hidden="true" />
            )}
            <span>
              {analyzing
                ? 'Analizando tus fotos…'
                : canCompareTwo
                  ? 'Analizar evolución visual'
                  : 'Analizar foto'}
            </span>
          </button>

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

          {photoReport && (
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl p-5 flex flex-col gap-3.5"
              style={{
                backgroundColor: 'var(--color-paper-2)',
                border: '1px solid var(--color-rule-strong)'
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                  {latestPhotoReport?.title}
                </span>
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  Análisis visual
                </span>
              </div>

              <h3 className="font-display font-bold text-lg">{photoReport.headline}</h3>

              <ul className="m-0 pl-0 list-none flex flex-col gap-2">
                {photoReport.visualChanges.map((item, i) => (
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

              <div
                className="pt-3 flex flex-col gap-2 text-sm"
                style={{ borderTop: '1px solid var(--color-rule)', color: 'var(--color-ink-2)' }}
              >
                <p>
                  <strong style={{ color: 'var(--color-ink)' }}>Coherencia con datos: </strong>
                  {photoReport.dataCoherence}
                </p>
                <p>
                  <strong style={{ color: 'var(--color-ink)' }}>Postura y luz: </strong>
                  {photoReport.postureAndSymmetry}
                </p>
              </div>

              <div
                className="pt-3 flex flex-col gap-1.5"
                style={{ borderTop: '1px solid var(--color-rule)' }}
              >
                <p className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>
                  Foco para las próximas 2 semanas
                </p>
                <ol
                  className="m-0 pl-5 flex flex-col gap-1 text-sm"
                  style={{ color: 'var(--color-ink-2)' }}
                >
                  {photoReport.nextTwoWeeksFocus.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ol>
                <p className="mt-2 text-sm font-medium" style={{ color: 'var(--color-accent)' }}>
                  {photoReport.encouragement}
                </p>
              </div>
            </motion.section>
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {[...checkinsWithAngle].reverse().map((entry) => (
            <GalleryPhotoCard
              key={entry.id}
              checkIn={entry}
              url={entry.photos[angle]!}
              units={units}
              onSelect={() => onEditCheckIn(entry)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
