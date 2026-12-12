import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, RefreshCw, Search } from 'lucide-react';
import type { SectorData, SectorToken, TimeframeWindow } from '../types/radar';
import type { AppThemeId } from '../hooks/useTheme';
import {
  computeSectorChangeForTokens,
  formatSignedPct,
  formatTokenPrice,
  formatUsdCompact,
  getChangeKey,
  getSectorEffectiveChange,
  getTimeframeMeta,
  isAnomalousChange,
  TIMEFRAMES,
} from '../utils/formatters';
import { CardWatermarkBar } from './CreatorWatermark';
import { getSectorHexColor, getSectorTheme } from '../utils/sectorColors';

interface SectorTokenInspectorProps {
  sector: SectorData | null;
  sectors: SectorData[];
  onSelectSector: (sector: SectorData) => void;
  timeframe: TimeframeWindow;
  anomalyFilter: boolean;
  theme?: AppThemeId;
  radarLoading?: boolean;
}

type SortKey =
  | 'marketCap'
  | 'volume24h'
  | 'change1h'
  | 'change24h'
  | 'change7d'
  | 'change14d'
  | 'change30d'
  | 'change1y';

function TokenTableSkeleton({ label }: { label?: string }) {
  return (
    <div className="mt-4 flex min-h-[420px] w-full flex-col rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-[#F5B841]">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        <span>{label || 'Syncing Solana tokens from CoinGecko...'}</span>
      </div>
      <div className="mt-4 space-y-2.5 flex-1">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
          <div
            key={row}
            className="flex h-10 w-full items-center justify-between gap-4 rounded-[6px] border border-white/[0.04] bg-[#14161D]/70 px-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-5 w-5 animate-pulse rounded-full bg-white/[0.1]" />
              <div className="h-3.5 w-24 animate-pulse rounded bg-white/[0.08]" />
              <div className="h-3 w-10 animate-pulse rounded bg-white/[0.05]" />
            </div>
            <div className="hidden items-center gap-4 sm:flex">
              <div className="h-3.5 w-14 animate-pulse rounded bg-white/[0.07]" />
              <div className="h-3.5 w-12 animate-pulse rounded bg-[#34D399]/15" />
              <div className="h-3.5 w-12 animate-pulse rounded bg-[#F87171]/15" />
              <div className="h-3.5 w-16 animate-pulse rounded bg-white/[0.08]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SectorTokenInspector({
  sector,
  sectors,
  onSelectSector,
  timeframe,
  anomalyFilter,
  theme = 'midnight',
  radarLoading = false,
}: SectorTokenInspectorProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('marketCap');
  const [sortDesc, setSortDesc] = useState(true);
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const tfMeta = getTimeframeMeta(timeframe);
  const activeChangeKey = getChangeKey(timeframe);

  const sectorId = sector?.id || null;

  // Smoothly scroll ONLY the horizontal tab container so the active tab is visible
  useEffect(() => {
    if (!sectorId) return;
    const container = tabBarRef.current;
    const btn = tabButtonRefs.current[sectorId];
    if (!container || !btn) return;
    const btnLeft = btn.offsetLeft;
    const btnWidth = btn.offsetWidth;
    const containerWidth = container.clientWidth;
    const targetLeft = Math.max(
      0,
      Math.min(container.scrollWidth - containerWidth, btnLeft - (containerWidth - btnWidth) / 2)
    );
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ left: targetLeft, behavior: 'smooth' });
    } else {
      container.scrollLeft = targetLeft;
    }
  }, [sectorId]);

  useEffect(() => {
    setQuery('');
  }, [sectorId]);

  const { activeTokens, excludedOutliers, sectorChange } = useMemo(() => {
    if (!sector) {
      return { activeTokens: [] as SectorToken[], excludedOutliers: 0, sectorChange: null };
    }
    const rawBase = Array.isArray(sector.topTokens) ? sector.topTokens : [];

    let outliers = 0;
    const anomalyFiltered = anomalyFilter
      ? rawBase.filter((t) => {
          const val = t[activeChangeKey];
          if (isAnomalousChange(val, timeframe)) {
            outliers += 1;
            return false;
          }
          return true;
        })
      : rawBase;

    const trimmed = query.trim().toLowerCase();
    const filtered = trimmed
      ? anomalyFiltered.filter(
          (t) =>
            t.name.toLowerCase().includes(trimmed) ||
            t.symbol.toLowerCase().includes(trimmed)
        )
      : anomalyFiltered;

    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return b.marketCap - a.marketCap;
      if (av === null) return 1;
      if (bv === null) return -1;
      const diff = av - bv;
      return sortDesc ? -diff : diff;
    });

    const computed =
      rawBase.length > 0
        ? computeSectorChangeForTokens(rawBase, timeframe, anomalyFilter).value
        : getSectorEffectiveChange(sector, timeframe, anomalyFilter);

    return {
      activeTokens: sorted,
      excludedOutliers: outliers,
      sectorChange: computed,
    };
  }, [sector, query, sortKey, sortDesc, timeframe, anomalyFilter, activeChangeKey]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((d) => !d);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const activityRatio =
    sector && sector.marketCap > 0 ? (sector.volume24h / sector.marketCap) * 100 : 0;

  return (
    <section
      id="tokens-section"
      className="terminal-panel animate-fade-in min-w-0 w-full p-4 sm:p-6 [overflow-anchor:none]"
    >
      {/* Sector Quick Selector */}
      <div
        ref={tabBarRef}
        className="no-scrollbar relative flex items-center gap-1.5 overflow-x-auto border-b border-[#1F1F23] pb-4"
      >
        {sectors.length === 0 && radarLoading
          ? [1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-[34px] w-28 shrink-0 animate-pulse rounded-[8px] border border-white/[0.06] bg-white/[0.04]"
              />
            ))
          : sectors.map((item) => {
              const active = item.id === sector?.id;
              const sectorThemeObj = getSectorTheme(item.id, theme);
              const topLogo = item.topTokens?.[0]?.image;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabButtonRefs.current[item.id] = el;
                  }}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onSelectSector(item)}
                  style={
                    active
                      ? {
                          borderColor: sectorThemeObj.hex,
                          backgroundColor: `${sectorThemeObj.hex}25`,
                          color: 'var(--ink-on-fill)',
                          boxShadow: `0 0 12px ${sectorThemeObj.hex}45`,
                        }
                      : {
                          borderColor: `${sectorThemeObj.hex}35`,
                          backgroundColor: `${sectorThemeObj.hex}0D`,
                        }
                  }
                  className={`min-h-[34px] rounded-[8px] border px-3 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 ${
                    active
                      ? 'font-bold scale-[1.02]'
                      : 'text-[#D4D4D8] hover:text-white hover:border-opacity-60'
                  }`}
                >
                  {topLogo ? (
                    <img
                      src={topLogo}
                      alt=""
                      className="h-4 w-4 rounded-full object-cover shrink-0 ring-1 ring-white/10"
                    />
                  ) : (
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: sectorThemeObj.hex }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
      </div>

      {!sector ? (
        radarLoading ? (
          <TokenTableSkeleton />
        ) : (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            Select a sector on the map above to view its top Solana tokens.
          </div>
        )
      ) : (
        <>
          {/* Selected Sector Header + Controls */}
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span
                  className="font-mono text-[11px] font-semibold"
                  style={{ color: getSectorHexColor(sector.id, theme) }}
                >
                  {sector.id}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {sector.solanaNative
                    ? 'Native Solana category'
                    : 'Solana ecosystem sector'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeTokens.length} tokens shown
                </span>
                {excludedOutliers > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] text-[var(--accent-amber)]">
                      {excludedOutliers} {tfMeta.label} anomaly filtered
                    </span>
                  </>
                )}
              </div>
              <h2 className="mt-1 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                <span style={{ color: getSectorHexColor(sector.id, theme) }}>{sector.label}</span>{' '}
                — Top Solana Tokens ({tfMeta.label})
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{sector.description}</p>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8A93]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter token or symbol..."
                  aria-label="Filter sector tokens"
                  className="min-h-[38px] w-full rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] pr-3 pl-8 text-xs text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#F5B841]/60 focus:outline-none sm:w-56"
                />
              </div>
            </div>
          </div>

          {/* Summary Bar */}
          <div className="mt-4 grid grid-cols-2 divide-y divide-[#1F1F23] rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3">
              <div className="micro-label">Solana Sector MC</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                {formatUsdCompact(sector.marketCap)}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="micro-label">Solana 24h Volume</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                {formatUsdCompact(sector.volume24h)}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="micro-label text-[#F5B841]">{tfMeta.label} Sector Flow</div>
              <div
                className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                  sectorChange === null
                    ? 'text-[#A1A1AA]'
                    : sectorChange >= 0
                    ? 'text-[#34D399]'
                    : 'text-[#F87171]'
                }`}
              >
                {formatSignedPct(sectorChange)}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="micro-label">Activity (Vol / MC)</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                {activityRatio.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Dense Terminal Token Table or Shimmer Skeleton */}
          {activeTokens.length === 0 ? (
            radarLoading ? (
              <TokenTableSkeleton label={`Syncing Solana tokens for ${sector.label}...`} />
            ) : (
              <div className="mt-4 flex min-h-[260px] w-full flex-col items-center justify-center rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] px-4 py-8 text-center text-xs leading-relaxed text-[#8A8A93]">
                {query ? (
                  <span className="max-w-sm">
                    No Solana tokens matched &ldquo;{query}&rdquo; in {sector.label}.
                  </span>
                ) : (
                  <span className="max-w-sm">
                    No tokens matched the current filter for {sector.label}.
                  </span>
                )}
              </div>
            )
          ) : (
            <div className="relative mt-4 min-h-[420px] max-h-[600px] w-full overflow-auto rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] [overflow-anchor:none]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#0A0A0B]">
                  <tr className="border-b border-[#1F1F23]">
                    <th className="micro-label px-4 py-2.5 text-left">#</th>
                    <th className="micro-label px-3 py-2.5 text-left">Token</th>
                    <th className="micro-label px-3 py-2.5 text-right">Price</th>
                    {TIMEFRAMES.map((tf) => {
                      const key = getChangeKey(tf.id);
                      const isTfActive = tf.id === timeframe;
                      const isSorted = sortKey === key;
                      return (
                        <th
                          key={tf.id}
                          className={`micro-label px-2.5 py-2.5 text-right ${
                            isTfActive ? 'text-[#F5B841]' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSort(key)}
                            className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isSorted || isTfActive ? 'text-[#F5B841]' : 'hover:text-[#F4F4F5]'
                            }`}
                          >
                            <span>{tf.label}</span>
                            <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                      );
                    })}
                    <th className="micro-label px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSort('volume24h')}
                        className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          sortKey === 'volume24h' ? 'text-[#F5B841]' : 'hover:text-[#F4F4F5]'
                        }`}
                      >
                        <span>24h Vol</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="micro-label px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSort('marketCap')}
                        className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          sortKey === 'marketCap' ? 'text-[#F5B841]' : 'hover:text-[#F4F4F5]'
                        }`}
                      >
                        <span>Market Cap</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F1F23]">
                  {activeTokens.map((token, idx) => (
                    <tr
                      key={token.id}
                      className="transition-colors hover:bg-[#16161A]"
                    >
                      <td className="px-4 py-2.5 font-mono text-[#8A8A93] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {token.image ? (
                            <img
                              src={token.image}
                              alt={token.name}
                              referrerPolicy="no-referrer"
                              className="h-5 w-5 rounded-full bg-[#16161A] object-cover shrink-0"
                            />
                          ) : (
                            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#16161A] font-mono text-[9px] font-semibold text-[#8A8A93] shrink-0">
                              {token.symbol.slice(0, 2)}
                            </div>
                          )}
                          <div className="flex min-w-0 items-baseline gap-2">
                            <span className="truncate font-medium text-[#F4F4F5] max-w-[120px] sm:max-w-[180px]">
                              {token.name}
                            </span>
                            <span className="font-mono text-[11px] text-[#8A8A93] shrink-0">
                              {token.symbol}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[#F4F4F5] tabular-nums">
                        {formatTokenPrice(token.currentPrice)}
                      </td>
                      {TIMEFRAMES.map((tf) => {
                        const key = getChangeKey(tf.id);
                        const val = token[key];
                        const isTfActive = tf.id === timeframe;
                        return (
                          <td
                            key={tf.id}
                            className={`px-2.5 py-2.5 text-right font-mono tabular-nums ${
                              isTfActive ? 'bg-[#16161A]/60 font-semibold' : ''
                            } ${
                              val === null
                                ? 'text-[#52525B]'
                                : val >= 0
                                ? isTfActive
                                  ? 'text-[#34D399]'
                                  : 'text-[#34D399]/85'
                                : isTfActive
                                ? 'text-[#F87171]'
                                : 'text-[#F87171]/85'
                            }`}
                          >
                            {formatSignedPct(val, 1)}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-right font-mono text-[#D4D4D8] tabular-nums">
                        {formatUsdCompact(token.volume24h)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#F4F4F5] tabular-nums">
                        {formatUsdCompact(token.marketCap)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <CardWatermarkBar dataSource="Data: CoinGecko" />
    </section>
  );
}
