import { useId, useLayoutEffect, useRef } from 'react';

const LIQUID_TOP = 86;
const LIQUID_SPAN = 152;

export type CupTone = 'empty' | 'calm' | 'high';

export interface CoffeeCupProps {
  level: number;
  referenceRatio: number;
  tone: CupTone;
  label: string;
}

export function CoffeeCup({ level, referenceRatio, tone, label }: CoffeeCupProps) {
  const rawId = useId().replace(/:/g, '');
  const wellId = `cup-well-${rawId}`;
  const brewId = `cup-brew-${rawId}`;
  const liquidRef = useRef<SVGGElement>(null);
  const levelRef = useRef(level);
  const shownRef = useRef(level);
  levelRef.current = clamp01(level);

  useLayoutEffect(() => {
    const media = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    let frame = 0;

    const paint = (value: number) => {
      shownRef.current = value;
      const node = liquidRef.current;
      if (!node) return;
      node.setAttribute('transform', `translate(0 ${(1 - value) * LIQUID_SPAN})`);
    };

    const tick = () => {
      const goal = levelRef.current;
      const current = shownRef.current;
      const next = media?.matches ? goal : current + (goal - current) * 0.18;
      const value = Math.abs(goal - next) < 0.0015 ? goal : next;
      paint(value);
      if (value !== goal) frame = requestAnimationFrame(tick);
    };

    paint(shownRef.current);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [level]);

  const referenceY = LIQUID_TOP + (1 - clamp01(referenceRatio)) * LIQUID_SPAN;
  const showReference = referenceRatio > 0.04 && referenceRatio < 0.96;

  return (
    <svg
      className={`cup-svg cup-${tone}`}
      viewBox="0 0 280 300"
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id={wellId}>
          <path d="M84 86 L78 210 Q78 238 128 238 Q178 238 178 210 L172 86 Z" />
        </clipPath>
        <linearGradient id={brewId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--cup-foam)" />
          <stop offset="16%" stopColor="var(--cup-brew)" />
          <stop offset="100%" stopColor="var(--cup-deep)" />
        </linearGradient>
      </defs>

      <ellipse className="cup-saucer-shadow" cx="128" cy="274" rx="88" ry="12" />
      <ellipse className="cup-saucer" cx="128" cy="266" rx="78" ry="10" />

      <path className="cup-body" d="M78 78 L70 214 Q70 248 128 248 Q186 248 186 214 L178 78 Z" />

      <g clipPath={`url(#${wellId})`}>
        <g ref={liquidRef} className="cup-level">
          <rect x="36" y={LIQUID_TOP} width="210" height="210" fill={`url(#${brewId})`} />
          <path
            className="cup-wave"
            d="M0 86 Q17.5 72 35 86 T70 86 T105 86 T140 86 T175 86 T210 86 T245 86 T280 86 T315 86 V116 H0 Z"
          >
            {prefersReducedMotion() ? null : (
              <animateTransform attributeName="transform" type="translate" from="0 0" to="-70 0" dur="2.8s" repeatCount="indefinite" />
            )}
          </path>
          <ellipse className="cup-crema" cx="128" cy="89" rx="42" ry="6.5" />
        </g>
      </g>

      {showReference ? (
        <line className="cup-reference" x1="86" x2="168" y1={referenceY} y2={referenceY} />
      ) : null}

      <path className="cup-outline" d="M78 78 L70 214 Q70 248 128 248 Q186 248 186 214 L178 78" />
      <path className="cup-gloss" d="M94 104 C90 148 92 188 98 220" />
      <ellipse className="cup-rim" cx="128" cy="78" rx="54" ry="12" />
      <path className="cup-handle" d="M178 110 C224 112 224 186 178 190" />

      {tone !== 'empty' && level > 0.18 ? (
        <g className="cup-steam" aria-hidden="true">
          <path d="M108 64 C108 52 98 48 100 34" />
          <path d="M128 60 C130 46 142 42 136 26" />
          <path d="M150 66 C154 54 144 48 148 36" />
        </g>
      ) : null}
    </svg>
  );
}

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clamp01(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
