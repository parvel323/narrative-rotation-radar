import { useMemo, useState } from 'react';
import { BarChart2, Coins, Crosshair, LayoutGrid, Radar, ShieldCheck } from 'lucide-react';
import type { BubbleMetric, QuadrantPairId, SectorData, TimeframeWindow } from '../types/radar';
import type { AppThemeId } from '../hooks/useTheme';
import {
  formatSignedPct,
  formatUsdCompact,
  getSectorEffectiveChange,
  getTimeframeMeta,
  QUADRANT_PAIRS,
  TIMEFRAMES,
} from '../utils/formatters';
import { SectionLabel, SectionTitle } from './SectionHeader';
import { getSectorHexColor } from '../utils/sectorColors';

interface SectorRadarMapProps {
  sectors: SectorData[];
  selectedSectorId: string | null;
  onSelectSector: (sector: SectorData) => void;
  timeframe: TimeframeWindow;
  onTimeframeChange: (tf: TimeframeWindow) => void;
  bubbleMetric: BubbleMetric;
  onBubbleMetricChange: (metric: BubbleMetric) => void;
  anomalyFilter: boolean;
  onAnomalyFilterChange: (enabled: boolean) => void;
  quadrantPair: QuadrantPairId;
  onQuadrantPairChange: (pair: QuadrantPairId) => void;
  loading: boolean;
  theme?: AppThemeId;
}

interface PackedBubble {
  sector: SectorData;
  x: number;
  y: number;
  r: number;
  change: number | null;
  metricValue: number;
}

const VIEW_W = 680;
const VIEW_H = 500;
const CENTER_X = VIEW_W / 2;
const CENTER_Y = VIEW_H / 2;

function packSectorBubbles(
  sectors: SectorData[],
  timeframe: TimeframeWindow,
  metric: BubbleMetric,
  anomalyFilter: boolean
): PackedBubble[] {
  if (sectors.length === 0) return [];

  const safeValues = sectors.map((s) => {
    const raw = Number(s?.[metric]);
    return Math.max(1, Number.isFinite(raw) ? raw : 0);
  });
  const maxVal = Math.max(...safeValues);
  const minVal = Math.min(...safeValues);

  const items = sectors
    .map((sector, idx) => {
      const val = safeValues[idx];
      const norm =
        maxVal === minVal || !Number.isFinite(maxVal) || !Number.isFinite(minVal)
          ? 0.6
          : Math.sqrt(Math.max(0, val - minVal) / Math.max(1, maxVal - minVal));
      const r = Number.isFinite(norm) ? 46 + norm * 38 : 54;
      return {
        sector,
        r,
        change: getSectorEffectiveChange(sector, timeframe, anomalyFilter),
        metricValue: val,
      };
    })
    .sort((a, b) => b.r - a.r);

  const placed: PackedBubble[] = items.map((item, idx) => {
    if (idx === 0) {
      return { ...item, x: CENTER_X, y: CENTER_Y };
    }
    const angle = idx * 2.3999632;
    const dist = 52 + Math.sqrt(idx) * 36;
    return {
      ...item,
      x: CENTER_X + Math.cos(angle) * dist * 1.15,
      y: CENTER_Y + Math.sin(angle) * dist * 0.86,
    };
  });

  const padding = 10;
  for (let iter = 0; iter < 110; iter += 1) {
    for (let i = 0; i < placed.length; i += 1) {
      const a = placed[i];
      a.x += (CENTER_X - a.x) * 0.04;
      a.y += (CENTER_Y - a.y) * 0.05;

      for (let j = i + 1; j < placed.length; j += 1) {
        const b = placed[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.r + b.r + padding;
        if (dist < minDist) {
          const overlap = (minDist - dist) * 0.52;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }

      const margin = a.r + 14;
      a.x = Math.max(margin, Math.min(VIEW_W - margin, a.x));
      a.y = Math.max(margin, Math.min(VIEW_H - margin, a.y));
    }
  }

  return placed;
}

export function SectorRadarMap({
  sectors,
  selectedSectorId,
  onSelectSector,
  timeframe,
  onTimeframeChange,
  bubbleMetric,
  onBubbleMetricChange,
  anomalyFilter,
  onAnomalyFilterChange,
  quadrantPair,
  onQuadrantPairChange,
  loading,
  theme = 'midnight',
}: SectorRadarMapProps) {
  const [viewMode, setViewMode] = useState<'radar' | 'table' | 'quadrant'>('radar');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const tfMeta = getTimeframeMeta(timeframe);
  const activePair = QUADRANT_PAIRS.find((p) => p.id === quadrantPair) || QUADRANT_PAIRS[1];

  const bubbles = useMemo(
    () => packSectorBubbles(sectors, timeframe, bubbleMetric, anomalyFilter),
    [sectors, timeframe, bubbleMetric, anomalyFilter]
  );

  const breadth = useMemo(() => {
    let inCount = 0;
    let outCount = 0;
    for (const s of sectors) {
      const ch = getSectorEffectiveChange(s, timeframe, anomalyFilter);
      if (ch !== null) {
        if (ch >= 0) inCount++;
        else outCount++;
      }
    }
    const total = inCount + outCount || sectors.length || 1;
    return {
      inflowCount: inCount,
      outflowCount: outCount,
      totalSectors: total,
      inPct: (inCount / total) * 100,
      outPct: (outCount / total) * 100,
    };
  }, [sectors, timeframe, anomalyFilter]);

  const sortedForTable = useMemo(() => {
    return [...sectors].sort((a, b) => {
      const ca = getSectorEffectiveChange(a, timeframe, anomalyFilter);
      const cb = getSectorEffectiveChange(b, timeframe, anomalyFilter);
      if (ca === null && cb === null) return b.marketCap - a.marketCap;
      if (ca === null) return 1;
      if (cb === null) return -1;
      return cb - ca;
    });
  }, [sectors, timeframe, anomalyFilter]);

  const totalMarketCap = useMemo(
    () => sectors.reduce((sum, s) => sum + s.marketCap, 0),
    [sectors]
  );

  const quadrantPoints = useMemo(() => {
    const padX = 64;
    const padY = 52;
    const rawPts = sectors
      .map((sector) => {
        const xVal = getSectorEffectiveChange(sector, activePair.xTf, anomalyFilter);
        const yVal = getSectorEffectiveChange(sector, activePair.yTf, anomalyFilter);
        if (xVal === null || yVal === null) return null;
        return { sector, xVal, yVal };
      })
      .filter((p): p is { sector: SectorData; xVal: number; yVal: number } => p !== null);

    const maxAbsX = Math.max(2, ...rawPts.map((p) => Math.abs(p.xVal))) * 1.15;
    const maxAbsY = Math.max(2, ...rawPts.map((p) => Math.abs(p.yVal))) * 1.15;

    return rawPts.map((p) => {
      const nx = Math.max(-1, Math.min(1, p.xVal / maxAbsX));
      const ny = Math.max(-1, Math.min(1, p.yVal / maxAbsY));
      const cx = CENTER_X + nx * (CENTER_X - padX);
      const cy = CENTER_Y - ny * (CENTER_Y - padY);
      return { ...p, cx, cy };
    });
  }, [sectors, activePair, anomalyFilter]);

  const activeTooltipSector = useMemo(() => {
    const targetId = hoveredId || selectedSectorId;
    if (!targetId) return null;
    const sector = sectors.find((s) => s.id === targetId);
    if (!sector) return null;
    const sharePct = totalMarketCap > 0 ? (sector.marketCap / totalMarketCap) * 100 : 0;
    const tokenTotal = sector.tokenCount || sector.topTokens.length;
    return {
      sector,
      change: getSectorEffectiveChange(sector, timeframe, anomalyFilter),
      sharePct,
      tokenTotal,
      xVal: getSectorEffectiveChange(sector, activePair.xTf, anomalyFilter),
      yVal: getSectorEffectiveChange(sector, activePair.yTf, anomalyFilter),
    };
  }, [sectors, totalMarketCap, hoveredId, selectedSectorId, timeframe, anomalyFilter, activePair]);

  const gridCols = [136, 272, 408, 544];
  const gridRows = [100, 200, 300, 400];

  return (
    <section
      id="radar-section"
      className="terminal-panel animate-fade-in min-w-0 w-full flex flex-col justify-between p-4 sm:p-6 [overflow-anchor:none]"
    >
      <div className="min-w-0">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#1F1F23] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <SectionLabel>Sector Flow Map</SectionLabel>
              <SectionTitle>Solana Sector Radar · {tfMeta.label}</SectionTitle>
            </div>

            {/* View Mode Toggle: Map (Cyan) / Table (Emerald) / Quadrant (Violet) */}
            <div
              className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[8px] border border-[rgba(255,255,255,0.08)] bg-[rgba(10,14,23,0.7)] p-1 backdrop-blur-md"
              role="group"
              aria-label="View mode"
            >
              {[
                { id: 'radar', label: 'Map', icon: Radar, color: '#06B6D4' },
                { id: 'table', label: 'Table', icon: LayoutGrid, color: '#10B981' },
                { id: 'quadrant', label: 'Quadrant', icon: Crosshair, color: '#8B5CF6' },
              ].map((vm) => {
                const Icon = vm.icon;
                const isActive = viewMode === vm.id;
                return (
                  <button
                    key={vm.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setViewMode(vm.id as any)}
                    style={
                      isActive
                        ? {
                            borderColor: vm.color,
                            backgroundColor: `${vm.color}22`,
                            color: 'var(--ink-on-fill)',
                            boxShadow: `0 0 10px ${vm.color}35`,
                          }
                        : undefined
                    }
                    className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                      isActive
                        ? 'border font-semibold'
                        : 'border-transparent text-[#8A8F98] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" style={{ color: vm.color }} />
                    <span>{vm.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exchange-style Timeframe Selector + Metric + Anomaly Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[8px] border border-[rgba(255,255,255,0.08)] bg-[rgba(10,14,23,0.7)] p-1 backdrop-blur-md"
              role="group"
              aria-label="Timeframe and sizing controls"
            >
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf.id;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onTimeframeChange(tf.id)}
                    className={`min-h-[28px] rounded-[5px] px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                      active
                        ? 'bg-[#F5B841] text-black border-[#F5B841] shadow-[0_0_10px_rgba(245,184,65,0.4)]'
                        : 'border-transparent text-[#8A8F98] hover:text-white hover:bg-white/5 hover:border-white/10'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}

              <span className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />

              {/* Metric Toggle: MC in Royal Blue (#3B82F6) */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onBubbleMetricChange('marketCap')}
                style={
                  bubbleMetric === 'marketCap'
                    ? {
                        borderColor: '#3B82F6',
                        backgroundColor: 'rgba(59, 130, 246, 0.22)',
                        boxShadow: '0 0 10px rgba(59, 130, 246, 0.35)',
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1 min-h-[28px] rounded-[5px] px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                  bubbleMetric === 'marketCap'
                    ? 'text-white border'
                    : 'border-transparent text-[#8A8F98] hover:text-white hover:bg-white/5'
                }`}
              >
                <Coins className="h-3 w-3 text-[#3B82F6]" />
                <span>MC</span>
              </button>

              {/* Metric Toggle: Vol in Vivid Violet (#A855F7) */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onBubbleMetricChange('volume24h')}
                style={
                  bubbleMetric === 'volume24h'
                    ? {
                        borderColor: '#A855F7',
                        backgroundColor: 'rgba(168, 85, 247, 0.22)',
                        boxShadow: '0 0 10px rgba(168, 85, 247, 0.35)',
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1 min-h-[28px] rounded-[5px] px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                  bubbleMetric === 'volume24h'
                    ? 'text-white border'
                    : 'border-transparent text-[#8A8F98] hover:text-white hover:bg-white/5'
                }`}
              >
                <BarChart2 className="h-3 w-3 text-[#A855F7]" />
                <span>Vol</span>
              </button>
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-2">
              {viewMode === 'quadrant' && (
                <div
                  className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[8px] border border-[rgba(255,255,255,0.08)] bg-[rgba(10,14,23,0.7)] p-1 backdrop-blur-md"
                  role="group"
                  aria-label="Quadrant timeframe pair"
                >
                  {QUADRANT_PAIRS.map((pair) => {
                    const active = quadrantPair === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onQuadrantPairChange(pair.id)}
                        className={`min-h-[28px] rounded-[5px] px-2.5 py-1 font-mono text-[11px] transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                          active
                            ? 'bg-[#F5B841] text-black font-bold border-[#F5B841] shadow-[0_0_10px_rgba(245,184,65,0.4)]'
                            : 'border-transparent text-[#8A8F98] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {pair.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Anomaly Filter in Amber/Gold */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onAnomalyFilterChange(!anomalyFilter)}
                title={`Filter tokens outside +${tfMeta.maxPositivePct}% / ${tfMeta.minNegativePct}% for ${tfMeta.label}`}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-[8px] border px-3 py-1 text-[11px] font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  anomalyFilter
                    ? 'border-[#F5B841]/60 bg-[#F5B841]/15 text-[#F5B841] shadow-[0_0_10px_rgba(245,184,65,0.2)] font-semibold'
                    : 'border-[rgba(255,255,255,0.08)] bg-[rgba(10,14,23,0.7)] text-[#8A8F98] hover:text-white hover:border-white/20'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#F5B841]" />
                <span>Anomaly Filter</span>
                <span className="font-mono text-[10px] opacity-80">
                  {anomalyFilter ? `<+${tfMeta.maxPositivePct}%` : 'Off'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Market Breadth Bar */}
        <div className="flex flex-col gap-1.5 rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] p-3 my-3">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#34D399] font-semibold">{breadth.inflowCount} Inflow</span>
            <span className="text-[#8A8A93]">Market Breadth ({breadth.totalSectors} sectors)</span>
            <span className="text-[#F87171] font-semibold">{breadth.outflowCount} Outflow</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#1F1F23]">
            <div
              className="bg-[#34D399] transition-all duration-500"
              style={{ width: `${breadth.inPct}%` }}
            />
            <div
              className="bg-[#F87171] transition-all duration-500"
              style={{ width: `${breadth.outPct}%` }}
            />
          </div>
        </div>

        {/* Legend Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
              <span>Inflow ({tfMeta.label} +)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F87171]" aria-hidden="true" />
              <span>Outflow ({tfMeta.label} -)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F5B841]" aria-hidden="true" />
              <span>Selected</span>
            </span>
          </div>

          <span className="micro-label">
            {viewMode === 'quadrant'
              ? `X: ${activePair.xTf.toUpperCase()} · Y: ${activePair.yTf.toUpperCase()}`
              : `Size: ${bubbleMetric === 'marketCap' ? 'Solana Market Cap' : '24h Volume'}`}
          </span>
        </div>

        {/* Main Visualization Viewport */}
        {loading && sectors.length === 0 ? (
          <div className="relative flex h-[340px] flex-col items-center justify-center overflow-hidden rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] sm:h-[440px]">
            <div className="relative flex items-center justify-center gap-4 sm:gap-7">
              <div className="h-20 w-20 animate-pulse rounded-full border border-white/10 bg-white/[0.04]" />
              <div className="h-28 w-28 animate-pulse rounded-full border border-[#34D399]/25 bg-[#34D399]/[0.06]" />
              <div className="h-24 w-24 animate-pulse rounded-full border border-[#8B5CF6]/25 bg-[#8B5CF6]/[0.06]" />
              <div className="hidden h-20 w-20 animate-pulse rounded-full border border-[#F87171]/25 bg-[#F87171]/[0.06] sm:block" />
            </div>
            <div className="mt-6 flex flex-col items-center gap-1.5 px-4 text-center">
              <p className="text-xs font-medium text-[#F4F4F5]">
                Syncing Solana narrative sectors from CoinGecko...
              </p>
              <p className="font-mono text-[11px] text-[#8A8F98]">
                Deriving 10 sectors and 1H–1Y flows from top 250 Solana tokens
              </p>
            </div>
          </div>
        ) : viewMode === 'radar' ? (
          <div className="chart-canvas relative overflow-hidden rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] p-2">
            {activeTooltipSector && (
              <div
                aria-live="polite"
                className="mb-2 flex min-h-[54px] flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#1F1F23] bg-[#111113] px-3 py-2 text-xs sm:mb-0 sm:min-h-0 sm:absolute sm:top-3 sm:right-3 sm:left-3 sm:z-10"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="font-semibold"
                    style={{ color: getSectorHexColor(activeTooltipSector.sector.id, theme) }}
                  >
                    {activeTooltipSector.sector.label}
                  </span>
                  <span className="text-[#3F3F46]">·</span>
                  <span
                    className={`font-mono font-medium tabular-nums ${
                      activeTooltipSector.change === null
                        ? 'text-[#A1A1AA]'
                        : activeTooltipSector.change >= 0
                        ? 'text-[#34D399]'
                        : 'text-[#F87171]'
                    }`}
                  >
                    {tfMeta.label}: {formatSignedPct(activeTooltipSector.change)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                  <span>
                    MC {formatUsdCompact(activeTooltipSector.sector.marketCap)} ({activeTooltipSector.sharePct.toFixed(1)}%)
                  </span>
                  <span>Vol {formatUsdCompact(activeTooltipSector.sector.volume24h)}</span>
                  <span>{activeTooltipSector.tokenTotal} tokens</span>
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="h-auto w-full select-none sm:pt-7"
              role="img"
              aria-label={`Solana sector narrative rotation bubble map for ${tfMeta.label}`}
            >
              <defs>
                <radialGradient id="glow-inflow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#34D399" stopOpacity={theme === 'light' ? 0.55 : 0.38} />
                  <stop offset="100%" stopColor="#34D399" stopOpacity={theme === 'light' ? 0.16 : 0.06} />
                </radialGradient>
                <radialGradient id="glow-outflow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#F87171" stopOpacity={theme === 'light' ? 0.5 : 0.38} />
                  <stop offset="100%" stopColor="#F87171" stopOpacity={theme === 'light' ? 0.14 : 0.06} />
                </radialGradient>
              </defs>

              {gridCols.map((gx) => (
                <line
                  key={`col-${gx}`}
                  x1={gx}
                  y1={0}
                  x2={gx}
                  y2={VIEW_H}
                  stroke="#1F1F23"
                  strokeWidth={1}
                />
              ))}
              {gridRows.map((gy) => (
                <line
                  key={`row-${gy}`}
                  x1={0}
                  y1={gy}
                  x2={VIEW_W}
                  y2={gy}
                  stroke="#1F1F23"
                  strokeWidth={1}
                />
              ))}

              {bubbles.map((b) => {
                const hasData = b.change !== null;
                const isInflow = hasData && (b.change as number) >= 0;
                const isSelected = b.sector.id === selectedSectorId;
                const isHovered = b.sector.id === hoveredId;
                const sectorHex = getSectorHexColor(b.sector.id, theme);

                const intensity = Math.min(1, Math.max(0.15, Math.abs(b.change ?? 0) / 15));
                const fillColor = !hasData
                  ? theme === 'light'
                    ? 'rgba(100, 116, 139, 0.18)'
                    : 'rgba(161, 161, 170, 0.08)'
                  : isSelected
                  ? 'rgba(245, 184, 65, 0.25)'
                  : isInflow
                  ? 'url(#glow-inflow)'
                  : 'url(#glow-outflow)';

                const strokeColor = isSelected
                  ? '#F5B841'
                  : isHovered
                  ? sectorHex
                  : `${sectorHex}CC`;

                const pctColor = !hasData ? '#A1A1AA' : isInflow ? '#34D399' : '#F87171';
                const tokenImages = (b.sector.topTokens || []).map((t) => t.image).filter(Boolean).slice(0, 3);

                return (
                  <g
                    key={b.sector.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${b.sector.label}: ${formatSignedPct(b.change)}, ${
                      bubbleMetric === 'marketCap' ? 'Market cap' : '24h volume'
                    } ${formatUsdCompact(b.metricValue)}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelectSector(b.sector)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSector(b.sector);
                      }
                    }}
                    onMouseEnter={() => setHoveredId(b.sector.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === b.sector.id ? null : prev))}
                    style={{ transform: `translate(${b.x}px, ${b.y}px)` }}
                    className="bubble-group-transition cursor-pointer focus:outline-none"
                  >
                    {isSelected && (
                      <circle
                        cx={0}
                        cy={0}
                        r={b.r + 5}
                        stroke="#F5B841"
                        strokeWidth={2}
                        fill="none"
                        strokeDasharray="4 2"
                        opacity={0.95}
                      />
                    )}

                    <circle
                      cx={0}
                      cy={0}
                      r={b.r}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      className="bubble-circle-transition"
                    />

                    {/* Top 2-3 Real CoinGecko Circular Token Logos inside Bubble */}
                    {tokenImages.map((imgUrl, tIdx) => {
                      const cxOffset = (tIdx - (tokenImages.length - 1) / 2) * 20;
                      return (
                        <g key={tIdx} transform={`translate(${cxOffset}, ${-b.r * 0.45})`}>
                          <circle cx={0} cy={0} r={9} fill="#16161A" stroke="#27272A" strokeWidth={1} />
                          <image
                            href={imgUrl}
                            x={-8}
                            y={-8}
                            width={16}
                            height={16}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath="circle(8px at 8px 8px)"
                          />
                        </g>
                      );
                    })}

                    <text
                      x={0}
                      y={b.r >= 46 ? 6 : 4}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize={
                        b.r >= 58
                          ? 13
                          : b.r >= 46
                          ? b.sector.label.length > 12
                            ? 10.5
                            : 11.5
                          : b.sector.label.length > 12
                          ? 9.5
                          : 10.5
                      }
                      fontWeight={700}
                      fontFamily="Inter, sans-serif"
                    >
                      {b.sector.label}
                    </text>

                    <text
                      x={0}
                      y={b.r >= 46 ? 22 : 18}
                      textAnchor="middle"
                      fill={pctColor}
                      fontSize={b.r >= 56 ? 12.5 : 11}
                      fontWeight={600}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {formatSignedPct(b.change, 1)}
                    </text>

                    {b.r >= 48 && (
                      <text
                        x={0}
                        y={37}
                        textAnchor="middle"
                        fill="#D4D4D8"
                        fontSize={10}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatUsdCompact(b.metricValue)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        ) : viewMode === 'quadrant' ? (
          <div className="chart-canvas relative overflow-hidden rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] p-2">
            {activeTooltipSector && (
              <div
                aria-live="polite"
                className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#1F1F23] bg-[#111113] px-3 py-2 text-xs sm:mb-0 sm:absolute sm:top-3 sm:right-3 sm:left-3 sm:z-10"
              >
                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                  <span
                    className="font-sans font-semibold"
                    style={{ color: getSectorHexColor(activeTooltipSector.sector.id, theme) }}
                  >
                    {activeTooltipSector.sector.label}
                  </span>
                  <span className="text-[#3F3F46]">·</span>
                  <span className="text-[#A1A1AA]">
                    {activePair.yTf.toUpperCase()}:{' '}
                    <span
                      className={
                        activeTooltipSector.yVal === null
                          ? 'text-[#A1A1AA]'
                          : activeTooltipSector.yVal >= 0
                          ? 'text-[#34D399]'
                          : 'text-[#F87171]'
                      }
                    >
                      {formatSignedPct(activeTooltipSector.yVal, 1)}
                    </span>
                  </span>
                  <span className="text-[#A1A1AA]">
                    {activePair.xTf.toUpperCase()}:{' '}
                    <span
                      className={
                        activeTooltipSector.xVal === null
                          ? 'text-[#A1A1AA]'
                          : activeTooltipSector.xVal >= 0
                          ? 'text-[#34D399]'
                          : 'text-[#F87171]'
                      }
                    >
                      {formatSignedPct(activeTooltipSector.xVal, 1)}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                  <span>MC {formatUsdCompact(activeTooltipSector.sector.marketCap)}</span>
                  <span>Vol {formatUsdCompact(activeTooltipSector.sector.volume24h)}</span>
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="h-auto w-full select-none sm:pt-7"
              role="img"
              aria-label={`Short-term ${activePair.yTf} vs long-term ${activePair.xTf} rotation quadrant`}
            >
              {/* Quadrant Background Tints */}
              <rect x={24} y={24} width={CENTER_X - 24} height={CENTER_Y - 24} fill={theme === 'light' ? 'rgba(180, 83, 9, 0.08)' : 'rgba(245, 184, 65, 0.03)'} />
              <rect x={CENTER_X} y={24} width={VIEW_W - 24 - CENTER_X} height={CENTER_Y - 24} fill={theme === 'light' ? 'rgba(4, 120, 87, 0.08)' : 'rgba(52, 211, 153, 0.04)'} />
              <rect x={24} y={CENTER_Y} width={CENTER_X - 24} height={VIEW_H - 24 - CENTER_Y} fill={theme === 'light' ? 'rgba(185, 28, 28, 0.08)' : 'rgba(248, 113, 113, 0.04)'} />
              <rect x={CENTER_X} y={CENTER_Y} width={VIEW_W - 24 - CENTER_X} height={VIEW_H - 24 - CENTER_Y} fill={theme === 'light' ? 'rgba(71, 85, 105, 0.08)' : 'rgba(161, 161, 170, 0.02)'} />

              {/* Subtle grid */}
              {gridCols.map((gx) => (
                <line
                  key={`qcol-${gx}`}
                  x1={gx}
                  y1={24}
                  x2={gx}
                  y2={VIEW_H - 24}
                  stroke="#1F1F23"
                  strokeWidth={1}
                />
              ))}
              {gridRows.map((gy) => (
                <line
                  key={`qrow-${gy}`}
                  x1={24}
                  y1={gy}
                  x2={VIEW_W - 24}
                  y2={gy}
                  stroke="#1F1F23"
                  strokeWidth={1}
                />
              ))}

              {/* Zero Crosshair Axes */}
              <line
                x1={CENTER_X}
                y1={24}
                x2={CENTER_X}
                y2={VIEW_H - 24}
                stroke="#2E2E35"
                strokeWidth={1.5}
              />
              <line
                x1={24}
                y1={CENTER_Y}
                x2={VIEW_W - 24}
                y2={CENTER_Y}
                stroke="#2E2E35"
                strokeWidth={1.5}
              />

              {/* Quadrant Labels */}
              <text x={VIEW_W - 36} y={42} textAnchor="end" fill="#34D399" fontSize={10} fontFamily="Inter, sans-serif" fontWeight={700}>
                ACCELERATING INFLOW (LEADING)
              </text>
              <text x={36} y={42} textAnchor="start" fill="#F5B841" fontSize={10} fontFamily="Inter, sans-serif" fontWeight={700}>
                EARLY REBOUND (IMPROVING)
              </text>
              <text x={VIEW_W - 36} y={VIEW_H - 34} textAnchor="end" fill="#A1A1AA" fontSize={10} fontFamily="Inter, sans-serif" fontWeight={700}>
                COOLING OFF (WEAKENING)
              </text>
              <text x={36} y={VIEW_H - 34} textAnchor="start" fill="#F87171" fontSize={10} fontFamily="Inter, sans-serif" fontWeight={700}>
                SUSTAINED OUTFLOW (LAGGING)
              </text>

              {/* Plotted Sectors with #1 Token CoinGecko Logo + Ring + Badge */}
              {quadrantPoints.map((pt) => {
                const isSelected = pt.sector.id === selectedSectorId;
                const isHovered = pt.sector.id === hoveredId;
                const tokenImg = pt.sector.topTokens?.[0]?.image;
                const yVal = pt.yVal ?? 0;
                const ringColor = yVal >= 0 ? '#34D399' : '#F87171';

                return (
                  <g
                    key={pt.sector.id}
                    role="button"
                    tabIndex={0}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelectSector(pt.sector)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSector(pt.sector);
                      }
                    }}
                    onMouseEnter={() => setHoveredId(pt.sector.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === pt.sector.id ? null : prev))}
                    style={{ transform: `translate(${pt.cx}px, ${pt.cy}px)` }}
                    className="bubble-group-transition cursor-pointer focus:outline-none"
                  >
                    <circle
                      cx={0}
                      cy={0}
                      r={16}
                      fill="#111113"
                      stroke={isSelected ? '#F5B841' : ringColor}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    {tokenImg ? (
                      <image
                        href={tokenImg}
                        x={-12}
                        y={-12}
                        width={24}
                        height={24}
                        preserveAspectRatio="xMidYMid slice"
                        clipPath="circle(12px at 12px 12px)"
                      />
                    ) : (
                      <circle cx={0} cy={0} r={12} fill="#27272A" />
                    )}
                    <text
                      x={0}
                      y={pt.cy < CENTER_Y ? 24 : -22}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="Inter, sans-serif"
                    >
                      {pt.sector.label}
                    </text>
                    <text
                      x={0}
                      y={pt.cy < CENTER_Y ? 38 : -8}
                      textAnchor="middle"
                      fill={yVal >= 0 ? '#34D399' : '#F87171'}
                      fontSize={10}
                      fontWeight={600}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {formatSignedPct(yVal, 1)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1F1F23]">
                  <th className="micro-label px-4 py-2.5 text-left text-[#A1A1AA]">Sector</th>
                  <th className="micro-label px-3 py-2.5 text-right text-[#F5B841]">
                    {tfMeta.label} Flow
                  </th>
                  <th className="micro-label px-3 py-2.5 text-right text-[#A1A1AA]">Solana MC</th>
                  <th className="micro-label px-3 py-2.5 text-right text-[#A1A1AA]">24h Vol</th>
                  <th className="micro-label px-3 py-2.5 text-right text-[#A1A1AA]">Activity</th>
                  <th className="micro-label px-4 py-2.5 text-right text-[#A1A1AA]">Tokens</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F23]">
                {sortedForTable.map((sector) => {
                  const ch = getSectorEffectiveChange(sector, timeframe, anomalyFilter);
                  const isSelected = sector.id === selectedSectorId;
                  const pos = ch !== null && ch >= 0;
                  const tokenTotal = sector.tokenCount || sector.topTokens.length;
                  const topLogos = (sector.topTokens || []).map((t) => t.image).filter(Boolean).slice(0, 3);

                  return (
                    <tr
                      key={sector.id}
                      onClick={() => onSelectSector(sector)}
                      className={`cursor-pointer transition-colors hover:bg-[#16161A] ${
                        isSelected ? 'bg-[#16161A]/80' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-[#F4F4F5] w-[160px] sm:w-[220px] min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex -space-x-1.5 overflow-hidden shrink-0">
                            {topLogos.length > 0 ? (
                              topLogos.map((lg, i) => (
                                <img
                                  key={i}
                                  src={lg}
                                  alt=""
                                  className="h-5 w-5 rounded-full object-cover bg-[#27272A] ring-1 ring-[#0A0A0B]"
                                />
                              ))
                            ) : (
                              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#27272A] text-[9px] text-white">
                                {sector.label.slice(0, 2)}
                              </div>
                            )}
                          </div>
                          <span
                            className="font-semibold truncate min-w-0"
                            style={{ color: getSectorHexColor(sector.id, theme) }}
                          >
                            {sector.label}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                          ch === null ? 'text-[#8A8A93]' : pos ? 'text-[#34D399]' : 'text-[#F87171]'
                        }`}
                      >
                        {formatSignedPct(ch, 1)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#F4F4F5] tabular-nums">
                        {formatUsdCompact(sector.marketCap)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#D4D4D8] tabular-nums">
                        {formatUsdCompact(sector.volume24h)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#A1A1AA] tabular-nums">
                        {sector.marketCap > 0 ? ((sector.volume24h / sector.marketCap) * 100).toFixed(1) + '%' : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#F4F4F5] tabular-nums">
                        {tokenTotal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[#1F1F23]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A8A93]">
          <span>Interactive Solana Narrative Flow Map</span>
          <span>Click any sector bubble, table row, or quadrant node to inspect tokens</span>
        </div>
      </div>
    </section>
  );
}
