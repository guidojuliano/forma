import { useId, useMemo, useState } from 'react';

export interface ChartPoint {
  date: string;
  label: string;
  value: number;
}

interface SmoothChartProps {
  points: ChartPoint[];
  unit: string;
  targetValue?: number;
  height?: number;
  ariaLabel: string;
}

export function SmoothChart({
  points,
  unit,
  targetValue,
  height = 190,
  ariaLabel
}: SmoothChartProps) {
  const gradId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 420;
  const padTop = 18;
  const padBottom = 28;
  const padLeft = 10;
  const padRight = 10;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const geometry = useMemo(() => {
    if (points.length === 0) return null;

    const values = points.map((p) => p.value);
    if (typeof targetValue === 'number') values.push(targetValue);
    let min = Math.min(...values);
    let max = Math.max(...values);

    if (max - min < 0.8) {
      min -= 0.8;
      max += 0.8;
    } else {
      const margin = (max - min) * 0.14;
      min -= margin;
      max += margin;
    }

    const toX = (i: number) =>
      points.length === 1 ? padLeft + innerW / 2 : padLeft + (i / (points.length - 1)) * innerW;
    const toY = (v: number) => padTop + (1 - (v - min) / (max - min)) * innerH;

    const coords = points.map((p, i) => ({
      ...p,
      x: toX(i),
      y: toY(p.value)
    }));

    // Smooth cubic bezier path
    let linePath = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i += 1) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx = (prev.x + curr.x) / 2;
      linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }

    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x} ${padTop + innerH} L ${coords[0].x} ${padTop + innerH} Z`
        : '';

    const targetY = typeof targetValue === 'number' ? toY(targetValue) : null;

    return { coords, linePath, areaPath, min, max, targetY };
  }, [points, targetValue, innerH, innerW]);

  if (!geometry || points.length === 0) {
    return null;
  }

  const activePoint =
    activeIndex !== null && geometry.coords[activeIndex]
      ? geometry.coords[activeIndex]
      : geometry.coords[geometry.coords.length - 1];

  const handlePointer = (clientX: number, rect: DOMRect) => {
    if (geometry.coords.length <= 1) return;
    const relX = ((clientX - rect.left) / rect.width) * width;
    let closestIdx = 0;
    let bestDist = Infinity;
    geometry.coords.forEach((c, idx) => {
      const d = Math.abs(c.x - relX);
      if (d < bestDist) {
        bestDist = d;
        closestIdx = idx;
      }
    });
    setActiveIndex(closestIdx);
  };

  return (
    <div className="w-full select-none">
      {/* Live readout bar */}
      <div className="flex items-baseline justify-between gap-2 mb-2 px-0.5">
        <div className="flex items-baseline gap-2">
          <span
            className="font-display font-extrabold tnum"
            style={{ fontSize: 'var(--text-xl)', color: 'var(--color-ink)' }}
          >
            {activePoint.value.toFixed(1)}&nbsp;{unit}
          </span>
          <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
            {activePoint.label}
          </span>
        </div>
        {typeof targetValue === 'number' && (
          <span className="text-xs font-medium tnum" style={{ color: 'var(--color-ink-2)' }}>
            Meta {targetValue.toFixed(1)}&nbsp;{unit}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block touch-none overflow-visible"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActiveIndex(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal guide hairlines */}
        {[0, 0.5, 1].map((t) => {
          const y = padTop + t * innerH;
          return (
            <line
              key={t}
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="var(--color-rule)"
              strokeWidth="1"
            />
          );
        })}

        {/* Target line */}
        {geometry.targetY !== null && (
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={geometry.targetY}
            y2={geometry.targetY}
            stroke="var(--color-positive)"
            strokeWidth="1.25"
            strokeDasharray="5 5"
          />
        )}

        {/* Area */}
        {geometry.areaPath && <path d={geometry.areaPath} fill={`url(#${gradId})`} />}

        {/* Curve */}
        {geometry.coords.length > 1 && (
          <path
            d={geometry.linePath}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Active vertical guide */}
        <line
          x1={activePoint.x}
          x2={activePoint.x}
          y1={padTop}
          y2={padTop + innerH}
          stroke="var(--color-accent)"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.6"
        />

        {/* Data dots */}
        {geometry.coords.map((c, idx) => {
          const isCurrent = c === activePoint;
          return (
            <circle
              key={`${c.date}-${idx}`}
              cx={c.x}
              cy={c.y}
              r={isCurrent ? 6 : points.length > 18 ? 0 : 3.2}
              fill={isCurrent ? 'var(--color-accent)' : 'var(--color-paper)'}
              stroke="var(--color-accent)"
              strokeWidth={isCurrent ? 2.5 : 2}
            />
          );
        })}

        {/* First and last date labels */}
        <text
          x={padLeft}
          y={height - 6}
          fill="var(--color-muted)"
          fontSize="11"
          fontFamily="var(--font-body)"
        >
          {geometry.coords[0].label}
        </text>
        {geometry.coords.length > 1 && (
          <text
            x={width - padRight}
            y={height - 6}
            textAnchor="end"
            fill="var(--color-muted)"
            fontSize="11"
            fontFamily="var(--font-body)"
          >
            {geometry.coords[geometry.coords.length - 1].label}
          </text>
        )}
      </svg>
    </div>
  );
}
