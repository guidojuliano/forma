interface FormaLogoMarkProps {
  size?: number;
  color?: string;
  className?: string;
}

/**
 * Exact modular geometric "F" monogram from the Forma brand identity sheet:
 * - Top right-shifted bar
 * - Mid-left square touching at corner
 * - Mid-right 45-degree beveled bar
 * - Bottom-left vertical pillar with curved top-left shoulder
 */
export function FormaLogoMark({
  size = 32,
  color = 'currentColor',
  className = ''
}: FormaLogoMarkProps) {
  return (
    <svg
      width={size}
      height={Math.round(size * 1.16)}
      viewBox="0 0 100 116"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Top horizontal bar */}
      <path d="M34 0H100V26H34V0Z" fill={color} />
      {/* Mid-left square */}
      <path d="M0 26H34V58H0V26Z" fill={color} />
      {/* Mid-right angled bar */}
      <path d="M60 44H84V71H34L60 44Z" fill={color} />
      {/* Bottom-left rounded-shoulder stem */}
      <path d="M34 71H22C9.85 71 0 80.85 0 93V116H34V71Z" fill={color} />
    </svg>
  );
}

interface FormaWordmarkProps {
  inverted?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'lg';
}

export function FormaWordmark({
  inverted = false,
  showTagline = false,
  size = 'sm'
}: FormaWordmarkProps) {
  const isLarge = size === 'lg';
  const markColor = inverted ? 'var(--color-accent-ink)' : 'var(--color-accent)';
  const wordColor = inverted ? 'var(--color-accent-ink)' : 'var(--color-ink)';
  const taglineColor = inverted ? 'var(--color-accent-ink-muted)' : 'var(--color-ink-2)';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <FormaLogoMark size={isLarge ? 38 : 24} color={markColor} />
      <span className="flex flex-col leading-none">
        <span
          className="font-display font-bold lowercase"
          style={{
            color: wordColor,
            fontSize: isLarge ? '2.4rem' : '1.55rem',
            letterSpacing: '-0.035em',
            lineHeight: 0.94
          }}
        >
          forma
        </span>
        {showTagline && (
          <span
            className="font-body font-medium uppercase mt-1 whitespace-nowrap"
            style={{
              color: taglineColor,
              fontSize: isLarge ? '0.6875rem' : '0.5rem',
              letterSpacing: isLarge ? '0.16em' : '0.09em',
              lineHeight: 1.1
            }}
          >
            SEGUIMIENTO &amp; PROGRESO
          </span>
        )}
      </span>
    </span>
  );
}
