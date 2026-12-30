import { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel: string;
  afterLabel: string;
  beforeMeta: string;
  afterMeta: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel,
  afterLabel,
  beforeMeta,
  afterMeta
}: BeforeAfterSliderProps) {
  const [percent, setPercent] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.max(4, Math.min(96, raw)));
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-[3/4] rounded-3xl overflow-hidden select-none touch-none"
      style={{
        backgroundColor: 'var(--color-paper-2)',
        border: '1px solid var(--color-rule-strong)'
      }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <img
        src={afterUrl}
        alt={`Después (${afterLabel})`}
        width={600}
        height={800}
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      <img
        src={beforeUrl}
        alt={`Antes (${beforeLabel})`}
        width={600}
        height={800}
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
      />

      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <div
          className="px-3 py-1.5 rounded-2xl text-left"
          style={{ backgroundColor: 'var(--color-scrim)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--color-ink-2)' }}>
            Antes · {beforeLabel}
          </p>
          <p className="font-display font-bold text-xs tnum" style={{ color: 'var(--color-ink)' }}>
            {beforeMeta}
          </p>
        </div>
        <div
          className="px-3 py-1.5 rounded-2xl text-right"
          style={{ backgroundColor: 'var(--color-scrim)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--color-accent)' }}>
            Después · {afterLabel}
          </p>
          <p className="font-display font-bold text-xs tnum" style={{ color: 'var(--color-ink)' }}>
            {afterMeta}
          </p>
        </div>
      </div>

      <div
        className="absolute top-0 bottom-0 w-0.5 pointer-events-none"
        style={{
          left: `${percent}%`,
          backgroundColor: 'var(--color-accent)',
          transform: 'translateX(-50%)'
        }}
        aria-hidden="true"
      />

      <div
        role="slider"
        tabIndex={0}
        aria-label="Deslizador de comparación Antes y Después"
        aria-valuemin={4}
        aria-valuemax={96}
        aria-valuenow={Math.round(percent)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setPercent((p) => Math.max(4, p - 5));
          if (e.key === 'ArrowRight') setPercent((p) => Math.min(96, p + 5));
        }}
        className="absolute top-1/2 w-11 h-11 rounded-full flex items-center justify-center cursor-ew-resize"
        style={{
          left: `${percent}%`,
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'var(--color-accent)',
          color: 'var(--color-accent-ink)',
          boxShadow: '0 4px 16px var(--color-shadow)'
        }}
      >
        <MoveHorizontal size={20} strokeWidth={2.5} aria-hidden="true" />
      </div>
    </div>
  );
}
