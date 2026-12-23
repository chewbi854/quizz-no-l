import React, { useEffect, useRef, useState } from 'react';

interface AnimatedScoreProps {
  from: number;
  to: number;
  durationMs?: number;
  delayMs?: number;
  active?: boolean;
  className?: string;
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Isolated 60fps score counter that updates only its own text node
 * so parent animated rows and SVGs never re-render during transforms.
 */
export const AnimatedScore: React.FC<AnimatedScoreProps> = ({
  from,
  to,
  durationMs = 780,
  delayMs = 0,
  active = true,
  className = '',
}) => {
  const [value, setValue] = useState<number>(() => (active && from !== to ? from : to));
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active || from === to) {
      setValue(to);
      return;
    }

    setValue(from);

    timerRef.current = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const ratio = Math.min(1, (now - start) / durationMs);
        setValue(Math.round(from + (to - from) * easeOutExpo(ratio)));
        if (ratio < 1) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [from, to, durationMs, delayMs, active]);

  return <span className={`tabular-nums ${className}`}>{value}</span>;
};
