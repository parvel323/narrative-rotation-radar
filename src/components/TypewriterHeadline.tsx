import { useEffect, useMemo, useState } from 'react';

export interface StoryChunk {
  text: string;
  type?: 'plain' | 'inflow' | 'outflow';
}

interface TypewriterHeadlineProps {
  chunks: StoryChunk[];
  timeframeKey: string;
  className?: string;
}

export function TypewriterHeadline({
  chunks,
  timeframeKey,
  className = '',
}: TypewriterHeadlineProps) {
  const totalLength = useMemo(
    () => chunks.reduce((acc, chunk) => acc + chunk.text.length, 0),
    [chunks]
  );

  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setVisibleChars(totalLength);
      return;
    }

    // Reset typing on mount or timeframe key change
    setVisibleChars(0);

    let charCount = 0;
    const interval = setInterval(() => {
      charCount += 1;
      setVisibleChars(charCount);
      if (charCount >= totalLength) {
        clearInterval(interval);
      }
    }, 22);

    return () => clearInterval(interval);
  }, [timeframeKey, totalLength]);

  // Render the slices of each chunk up to visibleChars
  let remainingChars = visibleChars;
  const renderedChunks = chunks.map((chunk, index) => {
    if (remainingChars <= 0) return null;
    const sliceLen = Math.min(chunk.text.length, remainingChars);
    remainingChars -= sliceLen;
    const textSlice = chunk.text.slice(0, sliceLen);

    if (chunk.type === 'inflow') {
      return (
        <span key={index} className="font-semibold text-[#34D399]">
          {textSlice}
        </span>
      );
    }
    if (chunk.type === 'outflow') {
      return (
        <span key={index} className="font-semibold text-[#F87171]">
          {textSlice}
        </span>
      );
    }
    return (
      <span key={index} className="text-[#D4D4D8]">
        {textSlice}
      </span>
    );
  });

  return (
    <div className={`min-h-[18px] text-xs leading-snug sm:min-h-[20px] ${className}`}>
      {renderedChunks}
      <span
        aria-hidden="true"
        className="ml-0.5 inline-block h-[13px] w-[1.5px] animate-cursor-blink align-middle bg-[#F5B841]"
      />
    </div>
  );
}
