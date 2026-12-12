import type { QuadrantPairId, SectorData, SectorToken, TimeframeWindow } from '../types/radar';

export interface TimeframeMeta {
  id: TimeframeWindow;
  label: string;
  storyNoun: string;
  storyTitle: string;
  maxPositivePct: number;
  minNegativePct: number;
}

export const TIMEFRAMES: TimeframeMeta[] = [
  { id: '1h', label: '1H', storyNoun: 'this hour', storyTitle: "This Hour's Story", maxPositivePct: 100, minNegativePct: -95 },
  { id: '24h', label: '24H', storyNoun: 'today', storyTitle: "Today's Story", maxPositivePct: 500, minNegativePct: -95 },
  { id: '7d', label: '7D', storyNoun: 'this week', storyTitle: "This Week's Story", maxPositivePct: 1000, minNegativePct: -95 },
  { id: '14d', label: '14D', storyNoun: 'over 14 days', storyTitle: '14-Day Story', maxPositivePct: 1000, minNegativePct: -95 },
  { id: '30d', label: '30D', storyNoun: 'this month', storyTitle: "This Month's Story", maxPositivePct: 3000, minNegativePct: -95 },
  { id: '1y', label: '1Y', storyNoun: 'this year', storyTitle: "This Year's Story", maxPositivePct: 3000, minNegativePct: -95 },
];

export const QUADRANT_PAIRS: Array<{
  id: QuadrantPairId;
  label: string;
  xTf: TimeframeWindow;
  yTf: TimeframeWindow;
}> = [
  { id: '1h_24h', label: '1H vs 24H', xTf: '24h', yTf: '1h' },
  { id: '24h_7d', label: '24H vs 7D', xTf: '7d', yTf: '24h' },
  { id: '7d_30d', label: '7D vs 30D', xTf: '30d', yTf: '7d' },
  { id: '30d_1y', label: '30D vs 1Y', xTf: '1y', yTf: '30d' },
];

export function getTimeframeMeta(tf: TimeframeWindow): TimeframeMeta {
  return TIMEFRAMES.find((t) => t.id === tf) || TIMEFRAMES[1];
}

export function getChangeKey(
  tf: TimeframeWindow
): 'change1h' | 'change24h' | 'change7d' | 'change14d' | 'change30d' | 'change1y' {
  switch (tf) {
    case '1h':
      return 'change1h';
    case '24h':
      return 'change24h';
    case '7d':
      return 'change7d';
    case '14d':
      return 'change14d';
    case '30d':
      return 'change30d';
    case '1y':
      return 'change1y';
  }
}

export function isAnomalousChange(value: number | null | undefined, tf: TimeframeWindow): boolean {
  if (value === null || value === undefined || !Number.isFinite(value)) return false;
  const meta = getTimeframeMeta(tf);
  return value > meta.maxPositivePct || value < meta.minNegativePct;
}

export function computeSectorChangeForTokens(
  tokens: SectorToken[],
  tf: TimeframeWindow,
  anomalyFilter: boolean
): { value: number | null; includedCount: number; excludedOutliers: number } {
  const key = getChangeKey(tf);
  let excludedOutliers = 0;
  const valid: Array<{ change: number; marketCap: number }> = [];

  for (const token of tokens) {
    const raw = token[key];
    if (raw === null || raw === undefined || !Number.isFinite(raw)) {
      continue; // Skip tokens missing data for this timeframe
    }
    if (anomalyFilter && isAnomalousChange(raw, tf)) {
      excludedOutliers += 1;
      continue;
    }
    valid.push({ change: raw, marketCap: token.marketCap > 0 ? token.marketCap : 0 });
  }

  if (valid.length === 0) {
    return { value: null, includedCount: 0, excludedOutliers };
  }

  const totalMc = valid.reduce((sum, item) => sum + item.marketCap, 0);
  if (totalMc > 0) {
    const weighted = valid.reduce(
      (sum, item) => sum + item.change * (item.marketCap / totalMc),
      0
    );
    return { value: weighted, includedCount: valid.length, excludedOutliers };
  }

  const avg = valid.reduce((sum, item) => sum + item.change, 0) / valid.length;
  return { value: avg, includedCount: valid.length, excludedOutliers };
}

export function getSectorEffectiveChange(
  sector: SectorData,
  tf: TimeframeWindow,
  anomalyFilter: boolean
): number | null {
  if (Array.isArray(sector.topTokens) && sector.topTokens.length > 0) {
    const computed = computeSectorChangeForTokens(sector.topTokens, tf, anomalyFilter);
    if (computed.includedCount > 0) return computed.value;
    if (anomalyFilter) return null;
  }
  const key = getChangeKey(tf);
  const raw = sector[key];
  if (raw === null || raw === undefined || !Number.isFinite(raw)) return null;
  if (anomalyFilter && isAnomalousChange(raw, tf)) return null;
  return raw;
}

export function formatUsdCompact(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0';
  if (value >= 1_000_000_000_000) return `$${(value / 1_000_000_000_000).toFixed(2)}T`;
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

export function formatTokenPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '$0.00';
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  if (price >= 0.01) return `$${price.toFixed(4)}`;
  if (price >= 0.0001) return `$${price.toFixed(6)}`;
  return `$${price.toPrecision(3)}`;
}

export function formatSignedPct(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(decimals)}%`;
}

export function formatUtcTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return (
    date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }) + ' UTC'
  );
}

export function formatUtcDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
