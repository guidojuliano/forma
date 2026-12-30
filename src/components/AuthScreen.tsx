import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import type { UserProfile } from '../types/domain';
import { api } from '../services/api';
import { FormaWordmark } from './FormaBrand';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const user = await api.login(email, password);
        onAuthenticated(user);
      } else {
        const user = await api.register({ name, email, password, inviteCode });
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos completar el acceso.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col justify-between"
      style={{ backgroundColor: 'var(--color-paper)' }}
    >
      {/* Top organic orange header with official brand lockup */}
      <div className="w-full shrink-0">
        <div
          className="px-6 pb-5 flex flex-col items-center text-center"
          style={{
            backgroundColor: 'var(--color-accent)',
            color: 'var(--color-accent-ink)',
            paddingTop: 'calc(var(--safe-top) + 38px)'
          }}
        >
          <FormaWordmark inverted showTagline size="lg" />
        </div>
        <div className="w-full overflow-hidden leading-none -mt-px" aria-hidden="true">
          <svg viewBox="0 0 480 42" preserveAspectRatio="none" className="block w-full h-[36px]">
            <path
              d="M0,0 L480,0 L480,14 C420,40 356,4 282,24 C208,44 148,6 74,26 C38,36 16,24 0,18 Z"
              fill="var(--color-accent)"
            />
          </svg>
        </div>
      </div>

      {/* Auth Form */}
      <main className="flex-1 flex flex-col justify-center px-6 py-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-5"
        >
          <div className="text-center">
            <h1 className="font-display font-extrabold text-2xl">
              {mode === 'login' ? 'Bienvenido de vuelta' : 'Creá tu cuenta'}
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--color-ink-2)' }}>
              {mode === 'login'
                ? 'Ingresá para ver tu evolución, medidas y fotos.'
                : 'Guardá tu progreso de forma privada en tu cuenta.'}
            </p>
          </div>

          {/* Mode toggle */}
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-full"
            style={{ backgroundColor: 'var(--color-paper-2)', border: '1px solid var(--color-rule)' }}
            role="tablist"
            aria-label="Tipo de acceso"
          >
            {(
              [
                { id: 'login', label: 'Iniciar sesión' },
                { id: 'register', label: 'Crear cuenta' }
              ] as const
            ).map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMode(item.id);
                    setError(null);
                  }}
                  className="pressable min-h-[40px] rounded-full text-sm font-semibold cursor-pointer border-0"
                  style={{
                    backgroundColor: active ? 'var(--color-accent)' : 'transparent',
                    color: active ? 'var(--color-accent-ink)' : 'var(--color-ink-2)'
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: 'var(--color-ink-2)' }}
                >
                  Tu nombre
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="given-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Julián"
                  className="field-input"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium mb-1.5"
                style={{ color: 'var(--color-ink-2)' }}
              >
                Correo electrónico
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="field-input"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium mb-1.5"
                style={{ color: 'var(--color-ink-2)' }}
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="field-input pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="icon-btn absolute right-0.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--color-muted)' }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-invite"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: 'var(--color-ink-2)' }}
                >
                  Código de invitación
                </label>
                <input
                  id="auth-invite"
                  name="inviteCode"
                  type="text"
                  autoComplete="off"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Ingresá tu código privado"
                  className="field-input"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium"
                style={{
                  backgroundColor: 'var(--color-danger-soft)',
                  color: 'var(--color-danger)',
                  border: '1px solid var(--color-danger)'
                }}
              >
                {error}
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full mt-2 min-h-[50px]">
              {busy ? (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Ingresar' : 'Crear mi cuenta'}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </motion.div>
      </main>

      <div
        className="px-6 text-center text-xs"
        style={{
          color: 'var(--color-muted)',
          paddingBottom: 'calc(var(--safe-bottom) + 18px)'
        }}
      >
        Tus fotos y registros son privados y solo visibles desde tu cuenta.
      </div>
    </div>
  );
}
