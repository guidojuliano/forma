import type { ReactNode } from 'react';
import { Settings } from 'lucide-react';
import { FormaWordmark } from './FormaBrand';

export { FormaWordmark };

interface WaveHeaderProps {
  title?: string;
  subtitle?: string;
  userName?: string;
  onOpenSettings: () => void;
  children?: ReactNode;
  compact?: boolean;
}

export function WaveHeader({
  title,
  subtitle,
  userName,
  onOpenSettings,
  children,
  compact = false
}: WaveHeaderProps) {
  const initial = userName?.trim().charAt(0).toUpperCase();

  return (
    <header className="relative w-full shrink-0" style={{ zIndex: 'var(--z-raised)' }}>
      <div
        className="w-full px-5"
        style={{
          backgroundColor: 'var(--color-accent)',
          color: 'var(--color-accent-ink)',
          paddingTop: 'calc(var(--safe-top) + 14px)',
          paddingBottom: compact ? '10px' : '16px'
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {title ? (
              <div className="min-w-0">
                <h1
                  className="font-display font-extrabold truncate"
                  style={{
                    fontSize: 'var(--text-2xl)',
                    lineHeight: 1.08,
                    letterSpacing: '-0.02em',
                    color: 'var(--color-accent-ink)'
                  }}
                >
                  {title}
                </h1>
                {subtitle && (
                  <p
                    className="truncate mt-0.5 font-medium"
                    style={{
                      fontSize: 'var(--text-sm)',
                      color: 'var(--color-accent-ink-muted)'
                    }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            ) : (
              <FormaWordmark inverted showTagline />
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="icon-btn font-display font-extrabold text-base"
            style={{
              backgroundColor: 'var(--color-accent-tint)',
              color: 'var(--color-accent-ink)'
            }}
            aria-label="Abrir perfil y ajustes"
          >
            {initial ? initial : <Settings size={20} aria-hidden="true" />}
          </button>
        </div>

        {children && <div className="mt-3">{children}</div>}
      </div>

      {/* Organic dual-crest wave transition */}
      <div
        className="w-full overflow-hidden leading-none pointer-events-none select-none -mt-px"
        style={{ backgroundColor: 'var(--color-paper)' }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 480 38" preserveAspectRatio="none" className="block w-full h-[30px]">
          <path
            d="M0,0 L480,0 L480,16 C428,36 372,4 304,22 C236,39 182,8 112,24 C62,35 28,22 0,14 Z"
            fill="var(--color-accent)"
          />
        </svg>
      </div>
    </header>
  );
}
