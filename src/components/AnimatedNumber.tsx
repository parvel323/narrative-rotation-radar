import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  formatter: (val: number) => string;
  durationMs?: number;
  className?: string;
  flashOnUpdate?: boolean;
}

export function AnimatedNumber({
  value,
  formatter,
  durationMs = 450,
  className = '',
  flashOnUpdate = true,
}: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState(safeTarget);
  const [isFlashing, setIsFlashing] = useState(false);
  const previousRef = useRef<number>(0);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      previousRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    if (prefersReduced) {
      previousRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    const startVal = previousRef.current;
    const delta = safeTarget - startVal;
    if (Math.abs(delta) < 1e-9) {
      setDisplay(safeTarget);
      return;
    }

    let flashTimer: ReturnType<typeof setTimeout> | undefined;
    if (flashOnUpdate) {
      setIsFlashing(true);
      flashTimer = setTimeout(() => setIsFlashing(false), 600);
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + delta * eased);

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        previousRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      if (flashTimer) clearTimeout(flashTimer);
    };
  }, [safeTarget, durationMs, flashOnUpdate]);

  return (
    <span
      className={`inline-block transition-colors ${
        isFlashing ? 'animate-value-flash px-0.5' : ''
      } ${className}`}
    >
      {formatter(display)}
    </span>
  );
}
