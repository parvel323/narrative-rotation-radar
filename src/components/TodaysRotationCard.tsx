import { useMemo, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import type { SectorData, TimeframeWindow } from '../types/radar';
import { downloadRotationCardPng } from '../utils/exportRotationCard';
import type { AppThemeId } from '../hooks/useTheme';
import {
  formatSignedPct,
  formatUsdCompact,
  formatUtcDate,
  getSectorEffectiveChange,
  getTimeframeMeta,
} from '../utils/formatters';
import { CardWatermarkBar } from './CreatorWatermark';
import { XTwitterLogo } from './BrandLogos';
import { SectionLabel, SectionTitle } from './SectionHeader';
import { getSectorTheme } from '../utils/sectorColors';

interface TodaysRotationCardProps {
  sectors: SectorData[];
  timeframe: TimeframeWindow;
  anomalyFilter: boolean;
  updatedAt: string;
  selectedSectorId: string | null;
  onSelectSector: (sector: SectorData) => void;
  loading: boolean;
  theme?: AppThemeId;
}

export function TodaysRotationCard({
  sectors,
  timeframe,
  anomalyFilter,
  updatedAt,
  selectedSectorId,
  onSelectSector,
  loading,
  theme = 'midnight',
}: TodaysRotationCardProps) {
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  const tfMeta = getTimeframeMeta(timeframe);

  const { inflows, outflows } = useMemo(() => {
    const withVal = sectors
      .map((sector) => ({
        sector,
        pct: getSectorEffectiveChange(sector, timeframe, anomalyFilter),
      }))
      .filter((item): item is { sector: SectorData; pct: number } => item.pct !== null);

    const topIn = withVal
      .filter((item) => item.pct > 0)
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);

    const topInIds = new Set(topIn.map((item) => item.sector.id));
    const topOut = withVal
      .filter((item) => !topInIds.has(item.sector.id))
      .sort((a, b) => a.pct - b.pct)
      .slice(0, 3);

    return { inflows: topIn, outflows: topOut };
  }, [sectors, timeframe, anomalyFilter]);

  const tweetText = useMemo(() => {
    const inLines = [0, 1, 2]
      .map((i) => {
        const item = inflows[i];
        return item
          ? `${i + 1}. ${item.sector.label} (${formatSignedPct(item.pct, 1)})`
          : `${i + 1}. Holding steady`;
      })
      .join('\n');
    const outLines = outflows
      .map((item, i) => `${i + 1}. ${item.sector.label} (${formatSignedPct(item.pct, 1)})`)
      .join('\n');

    return `Where is the money rotating ${tfMeta.storyNoun}? (${tfMeta.label} Solana flow)\n\nTop Inflows:\n${inLines}\n\nTop Outflows:\n${outLines}\n\nData: CoinGecko | Narrative Rotation Radar by @IParvel56536\nData: CoinGecko API · Solana · Not financial advice`;
  }, [inflows, outflows, tfMeta]);

  const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tweetText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS iframe
    }
  };

  const maxAbs = useMemo(() => {
    const all = [...inflows, ...outflows].map((item) => Math.abs(item.pct));
    return Math.max(1, ...all);
  }, [inflows, outflows]);

  const topIn = inflows[0];
  const topOut = outflows[0];

  return (
    <section
      id="rotation-section"
      className="terminal-panel animate-fade-in min-w-0 w-full flex flex-col justify-between p-4 sm:p-6 [overflow-anchor:none]"
    >
      <div>
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1F1F23] pb-4">
          <div>
            <SectionLabel>
              {tfMeta.label} Snapshot · {formatUtcDate(updatedAt) || 'Live'}
            </SectionLabel>
            <SectionTitle>{tfMeta.storyTitle}</SectionTitle>
          </div>

          <button
            type="button"
            disabled={loading || exporting || sectors.length === 0}
            onClick={async () => {
              setExporting(true);
              try {
                await downloadRotationCardPng(inflows, outflows, timeframe, updatedAt, theme);
              } finally {
                setExporting(false);
              }
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] border border-[#F5B841] bg-[#F5B841] px-3.5 py-1.5 text-xs font-bold text-black transition-all hover:bg-[#FBBF24] hover:shadow-[0_0_14px_rgba(245,184,65,0.4)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-black" />
            <span>{exporting ? 'Exporting...' : 'Download PNG'}</span>
          </button>
        </div>

        {/* Dynamic Timeframe Story Narrative */}
        <div className="mt-3 rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
          <SectionLabel>Narrative Summary · {tfMeta.storyNoun}</SectionLabel>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {topIn && topOut ? (
              <>
                Capital is rotating into{' '}
                <span className="font-semibold text-[var(--color-inflow)]">{topIn.sector.label}</span>{' '}
                ({formatSignedPct(topIn.pct, 1)}) {tfMeta.storyNoun}, while{' '}
                <span className="font-semibold text-[var(--color-outflow)]">{topOut.sector.label}</span>{' '}
                ({formatSignedPct(topOut.pct, 1)}) sees the steepest outflow.
              </>
            ) : topIn ? (
              <>
                <span className="font-semibold text-[var(--color-inflow)]">{topIn.sector.label}</span>{' '}
                leads Solana sector inflows ({formatSignedPct(topIn.pct, 1)}) {tfMeta.storyNoun}.
              </>
            ) : topOut ? (
              <>
                All tracked Solana sectors are flat or cooling off {tfMeta.storyNoun}, with{' '}
                <span className="font-semibold text-[var(--color-outflow)]">{topOut.sector.label}</span>{' '}
                ({formatSignedPct(topOut.pct, 1)}) lagging most.
              </>
            ) : (
              `Scanning Solana narrative flows ${tfMeta.storyNoun}.`
            )}
          </p>
        </div>

        {/* Loading skeleton */}
        {loading && sectors.length === 0 ? (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-32 animate-pulse rounded bg-white/[0.08]" />
              <div className="h-3 w-14 animate-pulse rounded bg-white/[0.06]" />
            </div>
            {[1, 2, 3].map((n) => (
              <div
                key={`in-${n}`}
                className="flex min-h-[52px] flex-col justify-center gap-2 rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-4 w-4 animate-pulse rounded-full bg-white/[0.1]" />
                    <div className="h-3.5 w-24 animate-pulse rounded bg-white/[0.08]" />
                  </div>
                  <div className="h-5 w-14 animate-pulse rounded-full bg-[#34D399]/15" />
                </div>
                <div className="h-[2px] w-2/3 animate-pulse rounded bg-[#34D399]/25" />
              </div>
            ))}
            <div className="pt-1 flex items-center justify-between">
              <div className="h-3 w-36 animate-pulse rounded bg-white/[0.08]" />
              <div className="h-3 w-14 animate-pulse rounded bg-white/[0.06]" />
            </div>
            {[1, 2, 3].map((n) => (
              <div
                key={`out-${n}`}
                className="flex min-h-[52px] flex-col justify-center gap-2 rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-4 w-4 animate-pulse rounded-full bg-white/[0.1]" />
                    <div className="h-3.5 w-24 animate-pulse rounded bg-white/[0.08]" />
                  </div>
                  <div className="h-5 w-14 animate-pulse rounded-full bg-[#F87171]/15" />
                </div>
                <div className="h-[2px] w-1/2 animate-pulse rounded bg-[#F87171]/25" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Top 3 Inflows */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                  <SectionLabel>Top 3 Inflow Sectors</SectionLabel>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {tfMeta.label} flow
                </span>
              </div>
              <div className="space-y-2">
                {[0, 1, 2].map((idx) => {
                  const item = inflows[idx];
                  if (!item) {
                    return (
                      <div
                        key={`holding-steady-${idx}`}
                        className="flex min-h-[50px] w-full flex-col justify-center gap-1.5 rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-left border-l-2 border-l-[var(--border-color)]"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                              0{idx + 1}
                            </span>
                            <span className="truncate text-xs font-medium text-[var(--text-muted)]">
                              Holding steady
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                            No positive inflow
                          </span>
                        </div>
                        <div className="h-[2px] w-full bg-[var(--border-color)]">
                          <div className="h-full w-1/5 bg-[var(--border-color)]" />
                        </div>
                      </div>
                    );
                  }

                  const barWidth = Math.min(100, Math.max(8, (Math.abs(item.pct) / maxAbs) * 100));
                  const isSelected = item.sector.id === selectedSectorId;
                  const theme = getSectorTheme(item.sector.id);
                  const topLogos = (item.sector.topTokens || []).map((t) => t.image).filter(Boolean).slice(0, 3);

                  return (
                    <button
                      key={item.sector.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onSelectSector(item.sector)}
                      className={`group flex min-h-[52px] w-full flex-col justify-center gap-1.5 rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] border-l-2 border-l-[#34D399] bg-[#34D399]/5 px-3.5 py-2 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                            0{idx + 1}
                          </span>
                          <div className="flex -space-x-1.5 overflow-hidden shrink-0">
                            {topLogos.length > 0 ? (
                              topLogos.map((lg, i) => (
                                <img
                                  key={i}
                                  src={lg}
                                  alt=""
                                  className="h-4 w-4 rounded-full object-cover bg-[#27272A] ring-1 ring-[#0A0A0B]"
                                />
                              ))
                            ) : (
                              <div className="flex h-4 w-4 items-center justify-center rounded-full bg-[#27272A] text-[8px] text-white">
                                {item.sector.label.slice(0, 2)}
                              </div>
                            )}
                          </div>
                          <span
                            className={`truncate text-xs font-semibold ${theme.textClass}`}
                          >
                            {item.sector.label}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden font-mono text-[11px] text-[var(--text-muted)] sm:inline tabular-nums">
                            Vol {formatUsdCompact(item.sector.volume24h)}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#34D399] bg-[#34D399]/15 px-2.5 py-0.5 rounded-full tabular-nums">
                            {formatSignedPct(item.pct)}
                          </span>
                        </div>
                      </div>
                      <div className="h-[2px] w-full bg-[var(--border-color)]">
                        <div
                          className="h-full bg-[#34D399] transition-all duration-300"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Top 3 Outflows */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F87171]" aria-hidden="true" />
                  <SectionLabel>Top 3 Outflow Sectors</SectionLabel>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {tfMeta.label} flow
                </span>
              </div>
              <div className="space-y-2">
                {outflows.map((item, idx) => {
                  const positive = item.pct >= 0;
                  const barWidth = Math.min(100, Math.max(8, (Math.abs(item.pct) / maxAbs) * 100));
                  const isSelected = item.sector.id === selectedSectorId;
                  const theme = getSectorTheme(item.sector.id);
                  const topLogos = (item.sector.topTokens || []).map((t) => t.image).filter(Boolean).slice(0, 3);
                  const accentColor = positive ? '#34D399' : '#F87171';

                  return (
                    <button
                      key={item.sector.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onSelectSector(item.sector)}
                      className={`group flex min-h-[52px] w-full flex-col justify-center gap-1.5 rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] border-l-2 border-l-[#F87171] bg-[#F87171]/5 px-3.5 py-2 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                            0{idx + 1}
                          </span>
                          <div className="flex -space-x-1.5 overflow-hidden shrink-0">
                            {topLogos.length > 0 ? (
                              topLogos.map((lg, i) => (
                                <img
                                  key={i}
                                  src={lg}
                                  alt=""
                                  className="h-4 w-4 rounded-full object-cover bg-[#27272A] ring-1 ring-[#0A0A0B]"
                                />
                              ))
                            ) : (
                              <div className="flex h-4 w-4 items-center justify-center rounded-full bg-[#27272A] text-[8px] text-white">
                                {item.sector.label.slice(0, 2)}
                              </div>
                            )}
                          </div>
                          <span
                            className={`truncate text-xs font-semibold ${theme.textClass}`}
                          >
                            {item.sector.label}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden font-mono text-[11px] text-[var(--text-muted)] sm:inline tabular-nums">
                            Vol {formatUsdCompact(item.sector.volume24h)}
                          </span>
                          <span
                            className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                              positive ? 'bg-[#34D399]/15 text-[#34D399]' : 'bg-[#F87171]/15 text-[#F87171]'
                            }`}
                          >
                            {formatSignedPct(item.pct)}
                          </span>
                        </div>
                      </div>
                      <div className="h-[2px] w-full bg-[var(--border-color)]">
                        <div
                          className="h-full transition-all duration-300"
                          style={{ width: `${barWidth}%`, backgroundColor: accentColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Share Actions & Watermark */}
      <div className="mt-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-[8px] border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] px-4 py-2 text-xs font-semibold text-white transition-all hover:border-white/30 hover:bg-white/10 hover:shadow-[0_0_12px_rgba(255,255,255,0.15)] whitespace-nowrap shrink-0"
          >
            <XTwitterLogo size={14} className="text-white" />
            <span>Share on X</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            disabled={sectors.length === 0}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[8px] border px-4 py-2 text-xs font-semibold transition-all disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer ${
              copied
                ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981] shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                : 'border-[#06B6D4]/30 bg-[#06B6D4]/10 text-[#06B6D4] hover:border-[#06B6D4]/60 hover:bg-[#06B6D4]/20 hover:text-white hover:shadow-[0_0_10px_rgba(6,182,212,0.2)]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#10B981]" />
                <span className="text-[#10B981]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#06B6D4]" />
                <span>Copy Post</span>
              </>
            )}
          </button>
        </div>

        <CardWatermarkBar dataSource="Data: CoinGecko" />
      </div>
    </section>
  );
}
