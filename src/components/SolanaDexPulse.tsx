import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { TrendingPool } from '../types/radar';
import { formatSignedPct, formatTokenPrice, formatUsdCompact, formatUtcTime } from '../utils/formatters';
import { CardWatermarkBar } from './CreatorWatermark';
import { DexBrandBadge, GeckoTerminalLogo } from './BrandLogos';
import { SectionLabel, SectionTitle } from './SectionHeader';

function PoolTokenLogo({ name, imageUrl }: { name: string; imageUrl?: string }) {
  const [failed, setFailed] = useState(false);
  const symbol = name.split('/')[0]?.trim() || 'SOL';
  const initial = symbol.slice(0, 2).toUpperCase();

  if (!imageUrl || failed) {
    return (
      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#27272A] text-[10px] font-semibold text-white shrink-0 border border-white/10">
        {initial}
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={symbol}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-6 w-6 rounded-full object-cover bg-[#16161A] shrink-0 border border-white/10"
    />
  );
}

interface SolanaDexPulseProps {
  pools: TrendingPool[];
  updatedAt: string | null;
  loading: boolean;
}

export function SolanaDexPulse({ pools, updatedAt, loading }: SolanaDexPulseProps) {
  return (
    <section
      id="dex-pulse-section"
      className="terminal-panel animate-fade-in min-w-0 w-full p-4 sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-[#1F1F23] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <SectionLabel>Onchain Trending &amp; Activity</SectionLabel>
          <SectionTitle>Solana Onchain DEX Pulse</SectionTitle>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#14B8A6]/10 border border-[#14B8A6]/30 text-[#14B8A6] font-mono text-[11px] font-semibold shadow-[0_0_8px_rgba(20,184,166,0.15)]">
            <GeckoTerminalLogo size={13} />
            <span>GeckoTerminal Feed</span>
          </div>
          {updatedAt && (
            <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums">
              Synced {formatUtcTime(updatedAt)}
            </span>
          )}
        </div>
      </div>

      {loading && pools.length === 0 ? (
        <div className="mt-4 space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-[6px] bg-[#16161A]" />
          ))}
        </div>
      ) : pools.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs leading-relaxed text-[#8A8A93] break-words">
          Onchain DEX pool feed is temporarily unavailable.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1F1F23]">
                <th className="micro-label px-3 py-2.5 text-left sm:px-4">Pool</th>
                <th className="micro-label hidden px-3 py-2.5 text-left sm:table-cell">DEX</th>
                <th className="micro-label px-2.5 py-2.5 text-right sm:px-3">Price</th>
                <th className="micro-label hidden px-3 py-2.5 text-right sm:table-cell">1H %</th>
                <th className="micro-label px-3 py-2.5 text-right sm:px-3">24H %</th>
                <th className="micro-label hidden px-3 py-2.5 text-right sm:table-cell">24h Vol</th>
                <th className="micro-label hidden px-3 py-2.5 text-right sm:table-cell">Liquidity</th>
                <th className="micro-label hidden px-4 py-2.5 text-right sm:table-cell">24h Txns</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1F23]">
              {pools.slice(0, 10).map((pool) => {
                const pos1 = pool.priceChange1h >= 0;
                const pos24 = pool.priceChange24h >= 0;
                return (
                  <tr
                    key={pool.id}
                    className="transition-colors hover:bg-[#16161A]"
                  >
                    <td className="px-3 py-2.5 font-medium text-[#F4F4F5] sm:px-4">
                      <a
                        href={pool.poolUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 hover:text-[#F5B841] transition-colors"
                      >
                        <PoolTokenLogo name={pool.name} imageUrl={pool.imageUrl} />
                        <span className="truncate max-w-[120px] sm:max-w-[200px]">
                          {pool.name}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#8A8A93]" />
                      </a>
                    </td>
                    <td className="hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                      <DexBrandBadge dexName={pool.dex} />
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-[#F4F4F5] tabular-nums whitespace-nowrap sm:px-3 font-semibold">
                      {formatTokenPrice(pool.baseTokenPriceUsd)}
                    </td>
                    <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold border ${
                          pos1
                            ? 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/25'
                            : 'bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/25'
                        }`}
                      >
                        {formatSignedPct(pool.priceChange1h, 1)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap sm:px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[11px] font-bold border ${
                          pos24
                            ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                            : 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30 shadow-[0_0_8px_rgba(239,68,68,0.2)]'
                        }`}
                      >
                        {formatSignedPct(pool.priceChange24h, 1)}
                      </span>
                    </td>
                    <td className="hidden px-3 py-2.5 text-right font-mono text-[#D4D4D8] tabular-nums sm:table-cell">
                      {formatUsdCompact(pool.volume24hUsd)}
                    </td>
                    <td className="hidden px-3 py-2.5 text-right font-mono text-[#D4D4D8] tabular-nums sm:table-cell">
                      {formatUsdCompact(pool.reserveUsd)}
                    </td>
                    <td className="hidden px-4 py-2.5 text-right font-mono text-[#A1A1AA] tabular-nums sm:table-cell">
                      {(pool.txns24h ?? 0).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CardWatermarkBar dataSource="Data: CoinGecko / GeckoTerminal" />
    </section>
  );
}
