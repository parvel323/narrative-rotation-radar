export type TimeframeWindow = '1h' | '24h' | '7d' | '14d' | '30d' | '1y';
export type BubbleMetric = 'marketCap' | 'volume24h';
export type QuadrantPairId = '1h_24h' | '24h_7d' | '7d_30d' | '30d_1y';

export interface SectorToken {
  id: string;
  symbol: string;
  name: string;
  image: string;
  currentPrice: number;
  marketCap: number;
  volume24h: number;
  change1h: number | null;
  change24h: number | null;
  change7d: number | null;
  change14d: number | null;
  change30d: number | null;
  change1y: number | null;
  marketCapRank: number | null;
}

export interface SectorData {
  id: string;
  label: string;
  shortLabel: string;
  cgCategoryName: string;
  solanaNative: boolean;
  categoryFallback?: boolean;
  description: string;
  marketCap: number;
  volume24h: number;
  change1h: number | null;
  change24h: number | null;
  change7d: number | null;
  change14d: number | null;
  change30d: number | null;
  change1y: number | null;
  tokenCount: number;
  topTokens: SectorToken[];
  globalMarketCap: number;
  globalVolume24h: number;
  globalChange24h: number | null;
}

export interface RadarResponse {
  sectors: SectorData[];
  featuredTokens?: SectorToken[];
  discoveredCategoryCount: number;
  solanaUniverseSize: number;
  updatedAt: string;
  cached: boolean;
  source: 'coingecko-live' | 'coingecko-stale-cache';
}

export interface TrendingPool {
  id: string;
  address: string;
  name: string;
  dex: string;
  baseTokenPriceUsd: number;
  volume24hUsd: number;
  reserveUsd: number;
  priceChange24h: number;
  priceChange1h: number;
  txns24h: number;
  poolUrl: string;
  imageUrl?: string;
}

export interface TrendingPoolsResponse {
  pools: TrendingPool[];
  updatedAt: string;
  cached: boolean;
}
