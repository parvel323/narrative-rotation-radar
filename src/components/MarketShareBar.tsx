import { useMemo, useState } from 'react';
import type { SectorData, TimeframeWindow } from '../types/radar';
import { SectionLabel } from './SectionHeader';
import { getSectorTheme } from '../utils/sectorColors';
import type { AppThemeId } from '../hooks/useTheme';
import {
  formatSignedPct,
  formatUsdCompact,
  getSectorEffectiveChange,
} from '../utils/formatters';

interface MarketShareBarProps {
  sectors: SectorData[];
  selectedSectorId: string | null;
  onSelectSector: (sector: SectorData) => void;
  timeframe: TimeframeWindow;
  anomalyFilter: boolean;
  theme?: AppThemeId;
  loading?: boolean;
}

export function MarketShareBar({
  sectors,
  selectedSectorId,
  onSelectSector,
  timeframe,
  anomalyFilter,
  theme = 'midnight',
  loading = false,
}: MarketShareBarProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const shares = useMemo(() => {
    const totalMc = sectors.reduce((sum, s) => sum + Math.max(0, s.marketCap), 0);
    if (totalMc <= 0) return [];
    return [...sectors]
      .filter((s) => s.marketCap > 0)
      .sort((a, b) => b.marketCap - a.marketCap)
      .map((sector) => {
        const themeObj = getSectorTheme(sector.id, theme);
        return {
          sector,
          pct: (sector.marketCap / totalMc) * 100,
          change: getSectorEffectiveChange(sector, timeframe, anomalyFilter),
          theme: themeObj,
        };
      });
  }, [sectors, timeframe, anomalyFilter, theme]);

  if (shares.length === 0) {
    if (!loading) return null;
    return (
      <section
        aria-label="Loading Solana sector market share"
        className="terminal-panel animate-fade-in min-w-0 w-full px-4 py-3.5 sm:px-6"
      >
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>Sector Market Share</SectionLabel>
          <div className="h-3.5 w-36 animate-pulse rounded-[4px] bg-white/[0.08]" />
        </div>
        <div className="mt-2.5 h-3 w-full animate-pulse rounded-[4px] bg-white/[0.08]" />
        <div className="mt-3 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-6 w-24 animate-pulse rounded-[6px] bg-white/[0.06]" />
          ))}
        </div>
      </section>
    );
  }

  const activeItem =
    shares.find((s) => s.sector.id === hoveredId) ||
    shares.find((s) => s.sector.id === selectedSectorId) ||
    shares[0];

  return (
    <section
      aria-label="Solana sector market share distribution"
      className="terminal-panel animate-fade-in min-w-0 w-full px-4 py-3.5 sm:px-6 [overflow-anchor:none]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionLabel>Sector Market Share</SectionLabel>
        {activeItem && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span
              className="h-2.5 w-2.5 rounded-[2px] shrink-0"
              style={{ backgroundColor: activeItem.theme.hex }}
              aria-hidden="true"
            />
            <span
              className="font-medium"
              style={{ color: activeItem.theme.hex }}
            >
              {activeItem.sector.label}
            </span>
            <span className="text-[var(--text-muted)]">{activeItem.pct.toFixed(1)}% share</span>
            <span className="opacity-40">·</span>
            <span className="text-[var(--text-secondary)]">{formatUsdCompact(activeItem.sector.marketCap)}</span>
            <span className="opacity-40">·</span>
            <span
              className={
                activeItem.change === null
                  ? 'text-[var(--text-muted)]'
                  : activeItem.change >= 0
                  ? 'text-[var(--color-inflow)]'
                  : 'text-[var(--color-outflow)]'
              }
            >
              {formatSignedPct(activeItem.change, 1)}
            </span>
          </div>
        )}
      </div>

      {/* Flat segmented allocation bar with bright distinct sector colors & 1px dark gaps */}
      <div className="mt-2.5 flex h-3 w-full gap-[1px] rounded-[4px] border border-[var(--border-color)] bg-[var(--bg-app)] p-[1px]">
        {shares.map((item) => {
          const isSelected = item.sector.id === selectedSectorId;
          const isHovered = item.sector.id === hoveredId;

          return (
            <button
              key={item.sector.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSelectSector(item.sector)}
              onMouseEnter={() => setHoveredId(item.sector.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === item.sector.id ? null : prev))}
              style={{
                width: `${Math.max(1.5, item.pct)}%`,
                backgroundColor: item.theme.hex,
              }}
              title={`${item.sector.label}: ${item.pct.toFixed(1)}% (${formatUsdCompact(item.sector.marketCap)})`}
              aria-label={`${item.sector.label}: ${item.pct.toFixed(1)}% market share`}
              className={`h-full rounded-[1px] transition-all cursor-pointer ${
                isSelected
                  ? 'outline outline-2 outline-[var(--accent-amber)] opacity-100 z-10 scale-y-110'
                  : isHovered
                  ? 'opacity-100'
                  : 'opacity-85 hover:opacity-100'
              }`}
            />
          );
        })}
      </div>

      {/* Matching Sector Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
        {shares.map((item) => {
          const isSelected = item.sector.id === selectedSectorId;
          const topLogo = item.sector.topTokens?.[0]?.image;
          return (
            <button
              key={item.sector.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSelectSector(item.sector)}
              onMouseEnter={() => setHoveredId(item.sector.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === item.sector.id ? null : prev))}
              style={
                isSelected
                  ? {
                      borderColor: item.theme.hex,
                      backgroundColor: `${item.theme.hex}22`,
                      boxShadow: `0 0 10px ${item.theme.hex}35`,
                    }
                  : {
                      borderColor: `${item.theme.hex}30`,
                      backgroundColor: `${item.theme.hex}0A`,
                    }
              }
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-1 transition-all cursor-pointer ${
                isSelected
                  ? 'font-bold text-white scale-[1.02]'
                  : 'hover:border-opacity-60 text-[#D4D4D8] hover:text-white'
              }`}
            >
              {topLogo ? (
                <img
                  src={topLogo}
                  alt=""
                  className="h-3.5 w-3.5 rounded-full object-cover shrink-0 ring-1 ring-white/10"
                />
              ) : (
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.theme.hex }}
                  aria-hidden="true"
                />
              )}
              <span
                style={!isSelected ? { color: item.theme.hex } : undefined}
                className={isSelected ? 'text-white font-semibold' : undefined}
              >
                {item.sector.label}
              </span>
              <span className="font-mono tabular-nums text-[#8A8F98]">
                {item.pct.toFixed(1)}%
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
