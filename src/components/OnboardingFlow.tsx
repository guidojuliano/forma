import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Camera, Check, Scale, Sparkles } from 'lucide-react';
import type { GoalType, UserProfile } from '../types/domain';
import { GOAL_LABELS } from '../types/domain';
import { FormaLogoMark, FormaWordmark } from './FormaBrand';

interface OnboardingFlowProps {
  profile: UserProfile;
  onComplete: (patch: Partial<UserProfile>) => Promise<void>;
}

const SLIDES = [
  {
    icon: Scale,
    title: 'Tu evolución, clara y ordenada',
    body: 'Registrá tu peso y medidas corporales en segundos y seguí tu tendencia real semana a semana.'
  },
  {
    icon: Camera,
    title: 'Compará tu antes y después',
    body: 'Guardá tus fotos privadas de frente, perfil y espalda y deslizá para ver cada cambio.'
  },
  {
    icon: Sparkles,
    title: 'Acompañamiento inteligente',
    body: 'Detectá estancamientos a tiempo, recibí observaciones de tus fotos y consultá con tu coach.'
  }
] as const;

export function OnboardingFlow({ profile, onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.name || '');
  const [goal, setGoal] = useState<GoalType>(profile.goal || 'fat_loss');
  const [heightCm, setHeightCm] = useState(profile.heightCm ? String(profile.heightCm) : '');
  const [targetWeightKg, setTargetWeightKg] = useState(
    profile.targetWeightKg ? String(profile.targetWeightKg) : ''
  );
  const [saving, setSaving] = useState(false);

  const isSetup = step === SLIDES.length;

  const handleFinish = async () => {
    setSaving(true);
    try {
      const h = parseFloat(heightCm.replace(',', '.'));
      const tw = parseFloat(targetWeightKg.replace(',', '.'));
      await onComplete({
        name: name.trim(),
        goal,
        heightCm: Number.isFinite(h) && h > 100 && h < 250 ? h : undefined,
        targetWeightKg: Number.isFinite(tw) && tw > 30 && tw < 300 ? tw : undefined,
        onboardingCompleted: true
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    try {
      await onComplete({ onboardingCompleted: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col justify-between"
      style={{ backgroundColor: 'var(--color-paper)' }}
    >
      {isSetup ? (
        <div className="w-full shrink-0">
          <div
            className="px-6 pb-4 flex flex-col items-center text-center"
            style={{
              backgroundColor: 'var(--color-accent)',
              color: 'var(--color-accent-ink)',
              paddingTop: 'calc(var(--safe-top) + 28px)'
            }}
          >
            <FormaWordmark inverted showTagline />
            <h1
              className="font-display font-extrabold mt-4"
              style={{ fontSize: 'var(--text-2xl)', lineHeight: 1.1 }}
            >
              Tu punto de partida
            </h1>
            <p className="mt-1 text-sm font-medium" style={{ color: 'var(--color-accent-ink-muted)' }}>
              Podés modificar estos datos cuando quieras desde tu perfil.
            </p>
          </div>
          <div className="w-full overflow-hidden leading-none -mt-px" aria-hidden="true">
            <svg viewBox="0 0 480 42" preserveAspectRatio="none" className="block w-full h-[34px]">
              <path
                d="M0,0 L480,0 L480,14 C420,40 356,4 282,24 C208,44 148,6 74,26 C38,36 16,24 0,18 Z"
                fill="var(--color-accent)"
              />
            </svg>
          </div>
        </div>
      ) : (
        <div
          className="px-6 flex items-center justify-between"
          style={{ paddingTop: 'calc(var(--safe-top) + 18px)' }}
        >
          <FormaWordmark showTagline />
          <button
            type="button"
            onClick={() => void handleSkip()}
            disabled={saving}
            className="pressable text-sm font-semibold px-3 min-h-[40px] rounded-full cursor-pointer"
            style={{ color: 'var(--color-ink-2)', backgroundColor: 'transparent', border: 0 }}
          >
            Omitir
          </button>
        </div>
      )}

      <main className="flex-1 flex flex-col justify-center px-6 py-6">
        <AnimatePresence mode="wait">
          {!isSetup ? (
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center"
            >
              {(() => {
                const SlideIcon = SLIDES[step].icon;
                return (
                  <div
                    className="w-24 h-24 rounded-3xl flex items-center justify-center mb-8"
                    style={{
                      backgroundColor: step === 0 ? 'var(--color-accent)' : 'var(--color-paper-2)',
                      border: `1px solid ${step === 0 ? 'var(--color-accent)' : 'var(--color-rule-strong)'}`,
                      color: step === 0 ? 'var(--color-accent-ink)' : 'var(--color-accent)'
                    }}
                  >
                    {step === 0 ? (
                      <FormaLogoMark size={42} color="var(--color-accent-ink)" />
                    ) : (
                      <SlideIcon size={42} strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </div>
                );
              })()}

              <h1
                className="font-display font-extrabold"
                style={{
                  fontSize: 'var(--text-3xl)',
                  lineHeight: 1.08,
                  letterSpacing: '-0.02em',
                  maxWidth: '16ch'
                }}
              >
                {SLIDES[step].title}
              </h1>

              <p
                className="mt-4 max-w-[34ch]"
                style={{ color: 'var(--color-ink-2)', fontSize: 'var(--text-base)' }}
              >
                {SLIDES[step].body}
              </p>

              <div className="flex items-center gap-2 mt-8" role="tablist" aria-label="Pasos de bienvenida">
                {SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={idx === step}
                    aria-label={`Paso ${idx + 1} de ${SLIDES.length}`}
                    onClick={() => setStep(idx)}
                    className="h-2.5 rounded-full cursor-pointer border-0 pressable"
                    style={{
                      width: idx === step ? '28px' : '10px',
                      backgroundColor:
                        idx === step ? 'var(--color-accent)' : 'var(--color-paper-4)'
                    }}
                  />
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="setup"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={(e) => {
                e.preventDefault();
                void handleFinish();
              }}
              className="flex flex-col gap-4"
            >
              <div>
                <label
                  htmlFor="ob-name"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: 'var(--color-ink-2)' }}
                >
                  Tu nombre
                </label>
                <input
                  id="ob-name"
                  name="name"
                  type="text"
                  autoComplete="given-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Julián"
                  className="field-input"
                />
              </div>

              <div>
                <span
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: 'var(--color-ink-2)' }}
                >
                  Objetivo principal
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {(Object.keys(GOAL_LABELS) as GoalType[]).map((g) => {
                    const selected = goal === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGoal(g)}
                        className="pressable flex items-center justify-between px-4 min-h-[46px] rounded-2xl text-left font-semibold text-sm cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                          border: `1px solid ${selected ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                          color: selected ? 'var(--color-accent)' : 'var(--color-ink)'
                        }}
                      >
                        <span>{GOAL_LABELS[g]}</span>
                        {selected && <Check size={18} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ob-height"
                    className="block text-sm font-medium mb-1.5"
                    style={{ color: 'var(--color-ink-2)' }}
                  >
                    Altura (cm)
                  </label>
                  <input
                    id="ob-height"
                    name="heightCm"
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
                    htmlFor="ob-target"
                    className="block text-sm font-medium mb-1.5"
                    style={{ color: 'var(--color-ink-2)' }}
                  >
                    Peso meta (kg)
                  </label>
                  <input
                    id="ob-target"
                    name="targetWeightKg"
                    type="text"
                    inputMode="decimal"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                    placeholder="78.0"
                    className="field-input tnum"
                  />
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </main>

      <div className="w-full shrink-0">
        <div className="w-full overflow-hidden leading-none -mb-px" aria-hidden="true">
          <svg viewBox="0 0 480 42" preserveAspectRatio="none" className="block w-full h-[34px]">
            <path
              d="M0,42 L480,42 L480,18 C430,2 370,34 298,16 C226,-2 162,36 92,16 C48,4 22,16 0,24 Z"
              fill="var(--color-accent)"
            />
          </svg>
        </div>
        <div
          className="px-6 pt-2 flex items-center justify-center"
          style={{
            backgroundColor: 'var(--color-accent)',
            paddingBottom: 'calc(var(--safe-bottom) + 22px)'
          }}
        >
          {!isSetup ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="pressable w-full min-h-[50px] rounded-full flex items-center justify-center gap-2 font-display font-extrabold text-base cursor-pointer border-0"
              style={{
                backgroundColor: 'var(--color-paper)',
                color: 'var(--color-ink)'
              }}
            >
              <span>{step === SLIDES.length - 1 ? 'Definir mi meta' : 'Siguiente'}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="pressable w-full min-h-[50px] rounded-full flex items-center justify-center gap-2 font-display font-extrabold text-base cursor-pointer border-0"
              style={{
                backgroundColor: 'var(--color-paper)',
                color: 'var(--color-ink)'
              }}
            >
              <span>{saving ? 'Guardando…' : 'Entrar a forma'}</span>
              <Check size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
