import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Check, Loader2, Ruler, Scale, Trash2, X } from 'lucide-react';
import type {
  BodyMeasurements,
  CheckIn,
  CheckInDraft,
  PhotoAngle,
  UnitSystem
} from '../types/domain';
import { MEASUREMENT_META, PHOTO_ANGLES } from '../types/domain';
import {
  cmToDisplay,
  displayToCm,
  displayToKg,
  kgToDisplay,
  todayIso
} from '../services/analytics';
import { compressImageBlob } from '../services/images';
import { useObjectUrl } from '../hooks/useObjectUrl';

interface CheckInSheetProps {
  open: boolean;
  units: UnitSystem;
  editingCheckIn?: CheckIn | null;
  latestCheckIn?: CheckIn;
  onClose: () => void;
  onSave: (draft: CheckInDraft) => Promise<void>;
  onDelete?: (id: number) => Promise<void>;
}

type SheetSection = 'weight' | 'measurements' | 'photos';

function PhotoSlotTile({
  angle,
  label,
  hint,
  existingUrl,
  newBlob,
  busy,
  onPick,
  onRemove
}: {
  angle: PhotoAngle;
  label: string;
  hint: string;
  existingUrl?: string;
  newBlob?: Blob;
  busy: boolean;
  onPick: (angle: PhotoAngle, file: File) => void;
  onRemove: (angle: PhotoAngle) => void;
}) {
  const blobUrl = useObjectUrl(newBlob);
  const previewUrl = blobUrl || existingUrl || null;

  return (
    <div
      className="relative rounded-2xl overflow-hidden flex flex-col"
      style={{
        backgroundColor: 'var(--color-paper-2)',
        border: `1px solid ${previewUrl ? 'var(--color-accent)' : 'var(--color-rule)'}`
      }}
    >
      <div className="relative aspect-[3/4] w-full flex items-center justify-center overflow-hidden">
        {previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt={`Foto de progreso: ${label}`}
              width={300}
              height={400}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => onRemove(angle)}
              aria-label={`Quitar foto de ${label}`}
              className="pressable absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border-0"
              style={{
                backgroundColor: 'var(--color-scrim)',
                color: 'var(--color-ink)'
              }}
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </>
        ) : (
          <label className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center cursor-pointer">
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onPick(angle, file);
                e.currentTarget.value = '';
              }}
            />
            {busy ? (
              <Loader2 size={24} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
            ) : (
              <Camera size={24} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            )}
            <span className="text-xs font-semibold" style={{ color: 'var(--color-ink)' }}>
              Subir {label.toLowerCase()}
            </span>
            <span className="text-[11px] leading-tight" style={{ color: 'var(--color-muted)' }}>
              {hint}
            </span>
          </label>
        )}
      </div>
      <div
        className="px-2.5 py-2 flex items-center justify-between"
        style={{ borderTop: '1px solid var(--color-rule)' }}
      >
        <span className="text-xs font-semibold">{label}</span>
        {previewUrl && (
          <label
            className="text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--color-accent)' }}
          >
            Cambiar
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onPick(angle, file);
                e.currentTarget.value = '';
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}

export function CheckInSheet({
  open,
  units,
  editingCheckIn,
  latestCheckIn,
  onClose,
  onSave,
  onDelete
}: CheckInSheetProps) {
  const [section, setSection] = useState<SheetSection>('weight');
  const [date, setDate] = useState(todayIso());
  const [weightInput, setWeightInput] = useState('');
  const [bodyFatInput, setBodyFatInput] = useState('');
  const [measureInputs, setMeasureInputs] = useState<Record<string, string>>({});
  const [existingPhotos, setExistingPhotos] = useState<Partial<Record<PhotoAngle, string>>>({});
  const [newPhotos, setNewPhotos] = useState<Partial<Record<PhotoAngle, Blob>>>({});
  const [removePhotos, setRemovePhotos] = useState<PhotoAngle[]>([]);
  const [notes, setNotes] = useState('');
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const [compressingAngle, setCompressingAngle] = useState<PhotoAngle | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const weightUnit = units === 'imperial' ? 'lb' : 'kg';
  const lengthUnit = units === 'imperial' ? 'in' : 'cm';

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setSection('weight');
    setNewPhotos({});
    setRemovePhotos([]);

    if (editingCheckIn) {
      setDate(editingCheckIn.date);
      setWeightInput(kgToDisplay(editingCheckIn.weightKg, units).toFixed(1));
      setBodyFatInput(
        typeof editingCheckIn.bodyFatPct === 'number' ? String(editingCheckIn.bodyFatPct) : ''
      );
      const nextM: Record<string, string> = {};
      for (const m of MEASUREMENT_META) {
        const val = editingCheckIn.measurements[m.key];
        if (typeof val === 'number') {
          nextM[m.key] = cmToDisplay(val, units).toFixed(1);
        }
      }
      setMeasureInputs(nextM);
      setExistingPhotos({ ...editingCheckIn.photos });
      setNotes(editingCheckIn.notes || '');
      setEnergy(editingCheckIn.energy);
    } else {
      setDate(todayIso());
      setWeightInput(latestCheckIn ? kgToDisplay(latestCheckIn.weightKg, units).toFixed(1) : '');
      setBodyFatInput('');
      setMeasureInputs({});
      setExistingPhotos({});
      setNotes('');
      setEnergy(undefined);
    }
  }, [open, editingCheckIn, latestCheckIn, units]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handlePhotoPick = async (angle: PhotoAngle, file: File) => {
    setError(null);
    setCompressingAngle(angle);
    try {
      const compressed = await compressImageBlob(file, 1280, 0.82);
      setNewPhotos((prev) => ({ ...prev, [angle]: compressed }));
      setRemovePhotos((prev) => prev.filter((a) => a !== angle));
    } catch {
      setError('No se pudo procesar la foto seleccionada. Probá con otra imagen.');
    } finally {
      setCompressingAngle(null);
    }
  };

  const handlePhotoRemove = (angle: PhotoAngle) => {
    setNewPhotos((prev) => {
      const next = { ...prev };
      delete next[angle];
      return next;
    });
    setExistingPhotos((prev) => {
      const next = { ...prev };
      delete next[angle];
      return next;
    });
    setRemovePhotos((prev) => (prev.includes(angle) ? prev : [...prev, angle]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedWeight = parseFloat(weightInput.replace(',', '.'));
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 20 || parsedWeight > 500) {
      setSection('weight');
      setError(`Ingresá un peso válido en ${weightUnit}.`);
      return;
    }

    const measurements: BodyMeasurements = {};
    for (const m of MEASUREMENT_META) {
      const raw = measureInputs[m.key]?.trim();
      if (raw) {
        const val = parseFloat(raw.replace(',', '.'));
        if (Number.isFinite(val) && val > 5 && val < 300) {
          measurements[m.key] = Number(displayToCm(val, units).toFixed(1));
        }
      }
    }

    const parsedBf = parseFloat(bodyFatInput.replace(',', '.'));
    const bodyFatPct =
      Number.isFinite(parsedBf) && parsedBf >= 3 && parsedBf <= 70 ? parsedBf : undefined;

    setSaving(true);
    try {
      await onSave({
        id: editingCheckIn?.id,
        date,
        weightKg: Number(displayToKg(parsedWeight, units).toFixed(2)),
        bodyFatPct,
        measurements,
        notes: notes.trim() || undefined,
        energy,
        newPhotos,
        removePhotos
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  const photoCount = PHOTO_ANGLES.filter((p) => Boolean(newPhotos[p.key] || existingPhotos[p.key])).length;
  const filledMeasurementsCount = Object.values(measureInputs).filter((v) => v.trim().length > 0).length;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkin-sheet-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0"
            style={{ backgroundColor: 'var(--color-scrim)' }}
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative w-full max-w-[480px] max-h-[92dvh] flex flex-col rounded-t-[28px] overflow-hidden"
            style={{
              backgroundColor: 'var(--color-paper)',
              borderTop: '1px solid var(--color-rule-strong)'
            }}
          >
            <div className="pt-3 pb-3 px-5 shrink-0">
              <div
                className="w-10 h-1 rounded-full mx-auto mb-3"
                style={{ backgroundColor: 'var(--color-rule-strong)' }}
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="checkin-sheet-title"
                  className="font-display font-extrabold"
                  style={{ fontSize: 'var(--text-xl)' }}
                >
                  {editingCheckIn ? 'Editar registro' : 'Nuevo registro'}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="icon-btn"
                  style={{ backgroundColor: 'var(--color-paper-2)', color: 'var(--color-ink)' }}
                  aria-label="Cerrar formulario"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div
                className="grid grid-cols-3 gap-1 p-1 rounded-full mt-3"
                style={{ backgroundColor: 'var(--color-paper-2)' }}
                role="tablist"
                aria-label="Secciones del registro"
              >
                {(
                  [
                    { id: 'weight', label: 'Peso', icon: Scale },
                    {
                      id: 'measurements',
                      label: filledMeasurementsCount > 0 ? `Medidas (${filledMeasurementsCount})` : 'Medidas',
                      icon: Ruler
                    },
                    {
                      id: 'photos',
                      label: photoCount > 0 ? `Fotos (${photoCount})` : 'Fotos',
                      icon: Camera
                    }
                  ] as const
                ).map((tab) => {
                  const active = section === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSection(tab.id)}
                      className="relative flex items-center justify-center gap-1.5 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer border-0 pressable"
                      style={{
                        color: active ? 'var(--color-accent-ink)' : 'var(--color-ink-2)',
                        backgroundColor: 'transparent'
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="sheet-seg-pill"
                          transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                          className="absolute inset-0 rounded-full"
                          style={{ backgroundColor: 'var(--color-accent)' }}
                          aria-hidden="true"
                        />
                      )}
                      <Icon size={14} className="relative shrink-0" aria-hidden="true" />
                      <span className="relative whitespace-nowrap">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              id="checkin-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-5 pb-4"
            >
              {error && (
                <div
                  role="alert"
                  className="mb-4 px-3.5 py-2.5 rounded-xl text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--color-danger-soft)',
                    color: 'var(--color-danger)',
                    border: '1px solid var(--color-danger)'
                  }}
                >
                  {error}
                </div>
              )}

              {section === 'weight' && (
                <div className="flex flex-col gap-4">
                  <div
                    className="p-4 rounded-2xl"
                    style={{ backgroundColor: 'var(--color-paper-2)' }}
                  >
                    <label
                      htmlFor="ci-weight"
                      className="block text-sm font-medium mb-2"
                      style={{ color: 'var(--color-ink-2)' }}
                    >
                      Peso corporal ({weightUnit})
                    </label>
                    <div className="flex items-baseline gap-2">
                      <input
                        id="ci-weight"
                        name="weight"
                        type="text"
                        inputMode="decimal"
                        required
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        placeholder="82.4"
                        className="w-full bg-transparent border-0 rounded-xl font-display font-extrabold tnum"
                        style={{
                          fontSize: 'var(--text-metric)',
                          lineHeight: 1.05,
                          color: 'var(--color-accent)'
                        }}
                      />
                      <span
                        className="font-display font-bold text-xl shrink-0"
                        style={{ color: 'var(--color-muted)' }}
                      >
                        {weightUnit}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <label
                        htmlFor="ci-date"
                        className="block text-sm font-medium mb-1.5"
                        style={{ color: 'var(--color-ink-2)' }}
                      >
                        Fecha
                      </label>
                      <input
                        id="ci-date"
                        name="date"
                        type="date"
                        required
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="field-input tnum"
                      />
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor="ci-bf"
                        className="block text-sm font-medium mb-1.5"
                        style={{ color: 'var(--color-ink-2)' }}
                      >
                        % Grasa (opcional)
                      </label>
                      <input
                        id="ci-bf"
                        name="bodyFatPct"
                        type="text"
                        inputMode="decimal"
                        value={bodyFatInput}
                        onChange={(e) => setBodyFatInput(e.target.value)}
                        placeholder="18.5"
                        className="field-input tnum"
                      />
                    </div>
                  </div>

                  <div>
                    <span
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: 'var(--color-ink-2)' }}
                    >
                      Energía / sensaciones (opcional)
                    </span>
                    <div className="grid grid-cols-5 gap-2">
                      {([1, 2, 3, 4, 5] as const).map((lvl) => {
                        const active = energy === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setEnergy(active ? undefined : lvl)}
                            className="pressable min-h-[42px] rounded-xl font-display font-bold tnum cursor-pointer"
                            style={{
                              backgroundColor: active ? 'var(--color-accent)' : 'var(--color-paper-2)',
                              color: active ? 'var(--color-accent-ink)' : 'var(--color-ink-2)',
                              border: `1px solid ${active ? 'var(--color-accent)' : 'var(--color-rule)'}`
                            }}
                          >
                            {lvl}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ci-notes"
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: 'var(--color-ink-2)' }}
                    >
                      Notas del día (opcional)
                    </label>
                    <textarea
                      id="ci-notes"
                      name="notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ej. En ayunas, semana de buena fuerza en piernas…"
                      className="field-input resize-none"
                    />
                  </div>
                </div>
              )}

              {section === 'measurements' && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
                    Cargá solo las medidas que tomaste hoy (en {lengthUnit}). La cintura es el mejor indicador junto al peso.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {MEASUREMENT_META.map((m) => {
                      const prevVal = latestCheckIn?.measurements[m.key];
                      const placeholder =
                        typeof prevVal === 'number'
                          ? cmToDisplay(prevVal, units).toFixed(1)
                          : '—';
                      return (
                        <div key={m.key}>
                          <label
                            htmlFor={`ci-m-${m.key}`}
                            className="block text-sm font-medium mb-1.5"
                            style={{ color: 'var(--color-ink-2)' }}
                          >
                            {m.label} ({lengthUnit})
                          </label>
                          <input
                            id={`ci-m-${m.key}`}
                            name={m.key}
                            type="text"
                            inputMode="decimal"
                            value={measureInputs[m.key] ?? ''}
                            onChange={(e) =>
                              setMeasureInputs((prev) => ({
                                ...prev,
                                [m.key]: e.target.value
                              }))
                            }
                            placeholder={placeholder}
                            className="field-input tnum"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {section === 'photos' && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
                    Tus fotos son privadas. Usá una luz y distancia similar para notar mejor los cambios.
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {PHOTO_ANGLES.map((item) => (
                      <PhotoSlotTile
                        key={item.key}
                        angle={item.key}
                        label={item.label}
                        hint={item.hint}
                        existingUrl={existingPhotos[item.key]}
                        newBlob={newPhotos[item.key]}
                        busy={compressingAngle === item.key}
                        onPick={(a, f) => void handlePhotoPick(a, f)}
                        onRemove={handlePhotoRemove}
                      />
                    ))}
                  </div>
                </div>
              )}
            </form>

            <div
              className="px-5 pt-3 flex items-center gap-2.5 shrink-0"
              style={{
                borderTop: '1px solid var(--color-rule)',
                backgroundColor: 'var(--color-paper)',
                paddingBottom: 'calc(var(--safe-bottom) + 14px)'
              }}
            >
              {editingCheckIn?.id && onDelete && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    await onDelete(editingCheckIn.id);
                    onClose();
                  }}
                  className="btn-secondary shrink-0 px-4"
                  style={{
                    borderColor: confirmDelete ? 'var(--color-danger)' : 'var(--color-rule-strong)',
                    color: confirmDelete ? 'var(--color-danger)' : 'var(--color-ink-2)'
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  <span>{confirmDelete ? 'Confirmar' : 'Borrar'}</span>
                </button>
              )}

              <button
                type="submit"
                form="checkin-form"
                disabled={saving || Boolean(compressingAngle)}
                className="btn-primary flex-1"
              >
                {saving ? (
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Check size={18} aria-hidden="true" />
                )}
                <span>{saving ? 'Guardando…' : editingCheckIn ? 'Actualizar' : 'Guardar registro'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
