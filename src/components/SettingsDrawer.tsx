import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Loader2, LogOut, Smartphone, Trash2, User, X } from 'lucide-react';
import type { GoalType, UnitSystem, UserProfile } from '../types/domain';
import { GOAL_LABELS } from '../types/domain';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface SettingsDrawerProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function SettingsDrawer({
  open,
  profile,
  onClose,
  onSaveProfile,
  onClearHistory,
  onLogout
}: SettingsDrawerProps) {
  const [name, setName] = useState(profile.name);
  const [goal, setGoal] = useState<GoalType>(profile.goal);
  const [units, setUnits] = useState<UnitSystem>(profile.units);
  const [heightCm, setHeightCm] = useState(profile.heightCm ? String(profile.heightCm) : '');
  const [targetWeightKg, setTargetWeightKg] = useState(
    profile.targetWeightKg ? String(profile.targetWeightKg) : ''
  );

  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setGoal(profile.goal);
    setUnits(profile.units);
    setHeightCm(profile.heightCm ? String(profile.heightCm) : '');
    setTargetWeightKg(profile.targetWeightKg ? String(profile.targetWeightKg) : '');
    setConfirmReset(false);
    setStatusMessage(null);
  }, [open, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const h = parseFloat(heightCm.replace(',', '.'));
      const tw = parseFloat(targetWeightKg.replace(',', '.'));
      await onSaveProfile({
        name: name.trim(),
        goal,
        units,
        heightCm: Number.isFinite(h) && h > 100 && h < 250 ? h : undefined,
        targetWeightKg: Number.isFinite(tw) && tw > 30 && tw < 300 ? tw : undefined
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 flex items-end sm:items-center justify-center"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0"
            style={{ backgroundColor: 'var(--color-scrim)' }}
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative w-full max-w-[480px] max-h-[92dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] overflow-hidden"
            style={{
              backgroundColor: 'var(--color-paper)',
              border: '1px solid var(--color-rule-strong)'
            }}
          >
            <div
              className="px-5 py-4 flex items-center justify-between shrink-0"
              style={{ borderBottom: '1px solid var(--color-rule)' }}
            >
              <h2 id="settings-title" className="font-display font-extrabold text-xl">
                Mi perfil
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="icon-btn"
                style={{ backgroundColor: 'var(--color-paper-2)' }}
                aria-label="Cerrar perfil"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <form
              id="settings-form"
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-5"
            >
              {/* Account badge */}
              <section
                className="rounded-2xl p-4 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  border: '1px solid var(--color-rule)'
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center font-display font-extrabold text-lg shrink-0"
                    style={{
                      backgroundColor: 'var(--color-accent)',
                      color: 'var(--color-accent-ink)'
                    }}
                  >
                    {profile.name ? (
                      profile.name.trim().charAt(0).toUpperCase()
                    ) : (
                      <User size={20} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-base truncate">
                      {profile.name || 'Mi cuenta'}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--color-muted)' }}>
                      {profile.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="btn-secondary shrink-0 px-3.5 text-xs"
                >
                  <LogOut size={14} aria-hidden="true" />
                  <span>Salir</span>
                </button>
              </section>

              {/* Profile Section */}
              <section className="flex flex-col gap-3">
                <h3 className="font-display font-bold text-base">Tus datos y meta</h3>

                <div>
                  <label
                    htmlFor="st-name"
                    className="block text-sm font-medium mb-1"
                    style={{ color: 'var(--color-ink-2)' }}
                  >
                    Nombre
                  </label>
                  <input
                    id="st-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tu nombre"
                    className="field-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="st-goal"
                    className="block text-sm font-medium mb-1"
                    style={{ color: 'var(--color-ink-2)' }}
                  >
                    Objetivo
                  </label>
                  <select
                    id="st-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value as GoalType)}
                    className="field-input"
                  >
                    {(Object.keys(GOAL_LABELS) as GoalType[]).map((g) => (
                      <option key={g} value={g}>
                        {GOAL_LABELS[g]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="st-height"
                      className="block text-sm font-medium mb-1"
                      style={{ color: 'var(--color-ink-2)' }}
                    >
                      Altura (cm)
                    </label>
                    <input
                      id="st-height"
                      type="text"
                      inputMode="decimal"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      placeholder="176"
                      className="field-input tnum"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="st-target"
                      className="block text-sm font-medium mb-1"
                      style={{ color: 'var(--color-ink-2)' }}
                    >
                      Peso meta (kg)
                    </label>
                    <input
                      id="st-target"
                      type="text"
                      inputMode="decimal"
                      value={targetWeightKg}
                      onChange={(e) => setTargetWeightKg(e.target.value)}
                      placeholder="78.0"
                      className="field-input tnum"
                    />
                  </div>
                </div>

                <div>
                  <span
                    className="block text-sm font-medium mb-1.5"
                    style={{ color: 'var(--color-ink-2)' }}
                  >
                    Unidades
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'metric', label: 'Métrico (kg / cm)' },
                        { id: 'imperial', label: 'Imperial (lb / in)' }
                      ] as const
                    ).map((u) => {
                      const active = units === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setUnits(u.id)}
                          className="pressable min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? 'var(--color-accent-soft)'
                              : 'var(--color-paper-2)',
                            border: `1px solid ${active ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                            color: active ? 'var(--color-accent)' : 'var(--color-ink)'
                          }}
                        >
                          {u.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Add to home screen helper (human language, no jargon) */}
              {!isInstalled && (
                <section
                  className="rounded-2xl p-4 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--color-paper-2)',
                    border: '1px solid var(--color-rule)'
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Smartphone
                      size={19}
                      className="shrink-0 mt-0.5"
                      style={{ color: 'var(--color-accent)' }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold">Llevala en tu pantalla de inicio</p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-2)' }}>
                        {canInstall
                          ? 'Instalala en tu celular para abrirla como cualquier app.'
                          : 'En iPhone tocá Compartir y luego “Agregar a inicio”.'}
                      </p>
                    </div>
                  </div>
                  {canInstall && (
                    <button
                      type="button"
                      onClick={() => void promptInstall()}
                      className="btn-primary shrink-0 px-3.5 text-xs"
                    >
                      Instalar
                    </button>
                  )}
                </section>
              )}

              {/* Reset history */}
              <section className="flex flex-col gap-2">
                {statusMessage && (
                  <p role="status" className="text-xs font-medium" style={{ color: 'var(--color-accent)' }}>
                    {statusMessage}
                  </p>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    if (!confirmReset) {
                      setConfirmReset(true);
                      return;
                    }
                    await onClearHistory();
                    setConfirmReset(false);
                    setStatusMessage('Se reinició tu historial correctamente.');
                  }}
                  className="btn-secondary w-full text-xs"
                  style={{
                    borderColor: confirmReset ? 'var(--color-danger)' : 'var(--color-rule)',
                    color: confirmReset ? 'var(--color-danger)' : 'var(--color-muted)'
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>
                    {confirmReset
                      ? 'Confirmar reinicio de mi historial'
                      : 'Reiniciar mi historial'}
                  </span>
                </button>
              </section>
            </form>

            <div
              className="px-5 pt-3 shrink-0"
              style={{
                borderTop: '1px solid var(--color-rule)',
                paddingBottom: 'calc(var(--safe-bottom) + 14px)'
              }}
            >
              <button type="submit" form="settings-form" disabled={saving} className="btn-primary w-full">
                {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                <span>{saving ? 'Guardando…' : 'Guardar cambios'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
