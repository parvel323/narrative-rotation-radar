import { useState } from 'react';
import { CoinGeckoLogo } from './CoinGeckoLogo';
import { GeckoTerminalLogo, XTwitterLogo } from './BrandLogos';

export const CREATOR_AVATAR_URL = 'https://unavatar.io/x/IParvel56536';
export const CREATOR_PROFILE_URL = 'https://x.com/IParvel56536';

interface CreatorBadgeProps {
  prefix?: string;
}

export function CreatorBadge({ prefix }: CreatorBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {prefix && <span className="text-[#8A8F98]">{prefix}</span>}
      <a
        href={CREATOR_PROFILE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 px-2 py-0.5 rounded-[6px] border border-white/10 bg-white/[0.02] hover:border-[#F5B841]/40"
      >
        <span className="relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#F5B841]/70 bg-[#111113]">
          {!imgFailed ? (
            <img
              src={CREATOR_AVATAR_URL}
              alt="Pavel"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-mono text-xs font-semibold text-white">P</span>
          )}
        </span>
        <span className="text-xs font-semibold text-white transition-colors group-hover:text-[#F5B841]">
          Pavel
        </span>
        <XTwitterLogo size={11} className="text-[#8A8F98] group-hover:text-white" />
      </a>
    </div>
  );
}

interface CardWatermarkBarProps {
  dataSource?: string;
}

export function CardWatermarkBar({ dataSource = 'Data: CoinGecko' }: CardWatermarkBarProps) {
  const isGeckoTerminal = dataSource.includes('GeckoTerminal');

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(255,255,255,0.08)] pt-3 text-xs text-[#8A8F98]">
      <CreatorBadge prefix="Narrative Rotation Radar by" />
      <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#A1A1AA] bg-white/[0.03] border border-white/10 px-2.5 py-1 rounded-[6px]">
        <span>Data:</span>
        <span className="inline-flex items-center gap-1 text-[#8DC63F] font-semibold">
          <CoinGeckoLogo size={14} />
          <span>CoinGecko</span>
        </span>
        {isGeckoTerminal && (
          <>
            <span>/</span>
            <span className="inline-flex items-center gap-1 text-[#14B8A6] font-semibold">
              <GeckoTerminalLogo size={14} />
              <span>GeckoTerminal</span>
            </span>
          </>
        )}
      </span>
    </div>
  );
}
