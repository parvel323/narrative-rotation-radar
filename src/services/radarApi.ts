import type {
  RadarResponse,
  SectorData,
  SectorToken,
  TrendingPool,
  TrendingPoolsResponse,
} from '../types/radar';
import { buildRadarFromMarkets, type RawMarketCoin } from '../utils/sectorClassifier';

const API_BASE = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const CG_SOLANA_BATCH_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&sparkline=false&price_change_percentage=1h,24h,7d,14d,30d,1y';
const GT_TRENDING_URL =
  'https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=1&include=base_token,quote_token';

const CACHE_TTL_MS = 5 * 60_000; // 5-minute TTL
const BACKGROUND_REFRESH_AGE_MS = 90_000; // Silently refresh if cached data is > 90s old
const MAX_STALE_AGE_MS = 24 * 60 * 60 * 1000;
const STORAGE_PREFIX = 'nrr_cache_v5:';
const RETRY_DELAYS_MS = [1500, 3000, 5000];

interface CacheRecord<T> {
  value: T;
  expiresAt: number;
  fetchedAt: number;
}

const memoryCache = new Map<string, CacheRecord<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();
let proxyDetectedUnavailable = false;

class ProxyUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProxyUnavailableError';
  }
}

class RateLimitError extends Error {
  constructor(message = 'CoinGecko rate limit reached. Please try again shortly.') {
    super(message);
    this.name = 'RateLimitError';
  }
}

function safeNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function nullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizeToken(t: Partial<SectorToken>): SectorToken | null {
  if (!t || typeof t.id !== 'string') return null;
  return {
    id: t.id,
    symbol: typeof t.symbol === 'string' ? t.symbol : '',
    name: typeof t.name === 'string' ? t.name : t.id,
    image: typeof t.image === 'string' ? t.image : '',
    currentPrice: Math.max(0, safeNum(t.currentPrice)),
    marketCap: Math.max(0, safeNum(t.marketCap)),
    volume24h: Math.max(0, safeNum(t.volume24h)),
    change1h: nullableNum(t.change1h),
    change24h: nullableNum(t.change24h),
    change7d: nullableNum(t.change7d),
    change14d: nullableNum(t.change14d),
    change30d: nullableNum(t.change30d),
    change1y: nullableNum(t.change1y),
    marketCapRank:
      typeof t.marketCapRank === 'number' && Number.isFinite(t.marketCapRank)
        ? t.marketCapRank
        : null,
  };
}

function normalizeRadarResponse(raw: unknown): RadarResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<RadarResponse>;
  if (!Array.isArray(obj.sectors)) return null;

  const sectors: SectorData[] = obj.sectors
    .filter((s): s is SectorData => Boolean(s && typeof s === 'object' && typeof s.id === 'string'))
    .map((s) => ({
      id: s.id,
      label: typeof s.label === 'string' && s.label ? s.label : s.id,
      shortLabel: typeof s.label === 'string' && s.label ? s.label : s.id,
      cgCategoryName: typeof s.cgCategoryName === 'string' ? s.cgCategoryName : (s.label || s.id),
      solanaNative: Boolean(s.solanaNative),
      categoryFallback: Boolean(s.categoryFallback),
      description: typeof s.description === 'string' ? s.description : '',
      marketCap: Math.max(0, safeNum(s.marketCap)),
      volume24h: Math.max(0, safeNum(s.volume24h)),
      change1h: nullableNum(s.change1h),
      change24h: nullableNum(s.change24h),
      change7d: nullableNum(s.change7d),
      change14d: nullableNum(s.change14d),
      change30d: nullableNum(s.change30d),
      change1y: nullableNum(s.change1y),
      tokenCount: Math.max(0, Math.round(safeNum(s.tokenCount))),
      topTokens: Array.isArray(s.topTokens)
        ? s.topTokens.map(normalizeToken).filter((t): t is SectorToken => t !== null)
        : [],
      globalMarketCap: Math.max(0, safeNum(s.globalMarketCap, safeNum(s.marketCap))),
      globalVolume24h: Math.max(0, safeNum(s.globalVolume24h, safeNum(s.volume24h))),
      globalChange24h: nullableNum(s.globalChange24h) ?? nullableNum(s.change24h),
    }));

  if (sectors.length === 0) return null;

  const featuredTokens = Array.isArray(obj.featuredTokens)
    ? obj.featuredTokens.map(normalizeToken).filter((t): t is SectorToken => t !== null)
    : undefined;

  return {
    sectors,
    featuredTokens,
    discoveredCategoryCount: safeNum(obj.discoveredCategoryCount, sectors.length),
    solanaUniverseSize: safeNum(obj.solanaUniverseSize, 0),
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : new Date().toISOString(),
    cached: Boolean(obj.cached),
    source: obj.source === 'coingecko-stale-cache' ? 'coingecko-stale-cache' : 'coingecko-live',
  };
}

function readCacheRecord<T>(key: string): CacheRecord<T> | null {
  const mem = memoryCache.get(key) as CacheRecord<T> | undefined;
  if (mem) return mem;

  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheRecord<T>;
    if (parsed && typeof parsed === 'object' && 'value' in parsed) {
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage errors or malformed JSON
  }
  return null;
}

function readCache<T>(key: string, allowStale = false): T | null {
  const rec = readCacheRecord<T>(key);
  if (!rec) return null;
  const now = Date.now();
  if (rec.expiresAt > now) return rec.value;
  if (allowStale && now - (rec.fetchedAt || 0) < MAX_STALE_AGE_MS) {
    return rec.value;
  }
  return null;
}

function writeCache<T>(key: string, value: T, ttlMs: number, persist = true): void {
  const now = Date.now();
  const record: CacheRecord<T> = {
    value,
    expiresAt: now + ttlMs,
    fetchedAt: now,
  };
  memoryCache.set(key, record);
  if (!persist) return;
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(record));
  } catch {
    // Ignore quota exceeded
  }
}

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return true;
  if (err instanceof ProxyUnavailableError) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'TypeError' ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed') ||
    msg.includes('upstream http 429') ||
    msg.includes('upstream http 5') ||
    msg.includes('rate limit')
  );
}

async function withAutoRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < RETRY_DELAYS_MS.length && isTransientNetworkError(err)) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function tryProxyJson<T>(path: string): Promise<T> {
  if (proxyDetectedUnavailable) {
    throw new ProxyUnavailableError('Proxy unavailable in static preview');
  }

  const res = await fetch(apiUrl(path), {
    headers: { Accept: 'application/json' },
  });

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const bodyText = await res.text();
  const trimmed = bodyText.trim();

  const looksLikeHtml =
    trimmed.startsWith('<') ||
    (!contentType.includes('application/json') && !trimmed.startsWith('{') && !trimmed.startsWith('['));

  if (looksLikeHtml || res.status === 404 || res.status === 405) {
    proxyDetectedUnavailable = true;
    throw new ProxyUnavailableError('Proxy returned HTML or 404');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(`Proxy returned invalid JSON (${res.status})`);
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? String((parsed as { error?: unknown }).error || '')
        : '';
    if (res.status === 429) {
      throw new RateLimitError(errMsg || undefined);
    }
    throw new Error(errMsg || `Proxy error (${res.status})`);
  }

  return parsed as T;
}

async function fetchDirectJson<T>(
  url: string,
  cacheKey: string,
  ttlMs: number,
  persist = true
): Promise<T> {
  const cached = readCache<T>(cacheKey);
  if (cached !== null) return cached;

  const existing = inFlight.get(cacheKey) as Promise<T> | undefined;
  if (existing) return existing;

  const task = (async (): Promise<T> => {
    try {
      let attempt = 0;
      let res: Response;
      while (true) {
        try {
          res = await fetch(url, { headers: { Accept: 'application/json' } });
          if (res.status === 429 && attempt < RETRY_DELAYS_MS.length) {
            const retryAfter = Number(res.headers.get('retry-after') || '0');
            const delayMs =
              retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : RETRY_DELAYS_MS[attempt];
            attempt += 1;
            await sleep(delayMs);
            continue;
          }
          if (res.status >= 500 && attempt < RETRY_DELAYS_MS.length) {
            const delayMs = RETRY_DELAYS_MS[attempt];
            attempt += 1;
            await sleep(delayMs);
            continue;
          }
          break;
        } catch (netErr) {
          if (attempt < RETRY_DELAYS_MS.length) {
            const delayMs = RETRY_DELAYS_MS[attempt];
            attempt += 1;
            await sleep(delayMs);
            continue;
          }
          throw netErr;
        }
      }

      if (res.status === 429) {
        const stale = readCache<T>(cacheKey, true);
        if (stale !== null) return stale;
        throw new RateLimitError();
      }

      if (!res.ok) {
        const stale = readCache<T>(cacheKey, true);
        if (stale !== null) return stale;
        throw new Error(`Upstream API returned HTTP ${res.status}`);
      }

      const text = await res.text();
      const trimmed = text.trim();
      if (trimmed.startsWith('<') || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
        const stale = readCache<T>(cacheKey, true);
        if (stale !== null) return stale;
        throw new Error('Upstream API returned a non-JSON response.');
      }

      const data = JSON.parse(trimmed) as T;
      writeCache(cacheKey, data, ttlMs, persist);
      return data;
    } catch (err) {
      const stale = readCache<T>(cacheKey, true);
      if (stale !== null) return stale;
      throw err;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, task);
  return task;
}

const RADAR_CACHE_KEY = 'radar_batched_v5';

async function fetchRadarFromNetwork(forceRefresh: boolean): Promise<RadarResponse> {
  const flightKey = forceRefresh ? 'radar_net_force' : 'radar_net_shared';
  const existing = inFlight.get(flightKey) as Promise<RadarResponse> | undefined;
  if (existing) return existing;

  const task = (async (): Promise<RadarResponse> => {
    try {
      // Try fast Express backend proxy first (single batched 250-token CoinGecko request)
      try {
        const suffix = forceRefresh ? '?refresh=1' : '';
        const raw = await withAutoRetry(() => tryProxyJson<RadarResponse>(`/api/radar${suffix}`));
        const data = normalizeRadarResponse(raw);
        if (!data) {
          throw new ProxyUnavailableError('Proxy returned incomplete radar payload');
        }
        writeCache(RADAR_CACHE_KEY, data, CACHE_TTL_MS, true);
        return data;
      } catch {
        // Direct single-call fallback from browser (also 1 batched 250-token CoinGecko request)
        const rawCoins = await fetchDirectJson<RawMarketCoin[]>(
          CG_SOLANA_BATCH_URL,
          'cg_solana_250_raw_v5',
          CACHE_TTL_MS,
          false
        );
        const data = buildRadarFromMarkets(rawCoins, new Date().toISOString());
        if (data.sectors.length === 0) {
          throw new Error('No Solana sector data returned from CoinGecko.');
        }
        writeCache(RADAR_CACHE_KEY, data, CACHE_TTL_MS, true);
        return data;
      }
    } finally {
      inFlight.delete(flightKey);
    }
  })();

  inFlight.set(flightKey, task);
  return task;
}

export async function fetchRadarData(
  forceRefresh = false,
  onBackgroundUpdate?: (fresh: RadarResponse) => void
): Promise<RadarResponse> {
  if (!forceRefresh) {
    const rec = readCacheRecord<RadarResponse>(RADAR_CACHE_KEY);
    const normalized = rec ? normalizeRadarResponse(rec.value) : null;
    if (rec && normalized) {
      const now = Date.now();
      const isFresh = rec.expiresAt > now;
      const isUsableStale = !isFresh && now - (rec.fetchedAt || 0) < MAX_STALE_AGE_MS;

      if (isFresh || isUsableStale) {
        const shouldBgRefresh = !isFresh || now - (rec.fetchedAt || 0) > BACKGROUND_REFRESH_AGE_MS;
        if (shouldBgRefresh && onBackgroundUpdate) {
          fetchRadarFromNetwork(false)
            .then((fresh) => {
              onBackgroundUpdate(fresh);
            })
            .catch(() => {
              // Silent background refresh
            });
        }
        return {
          ...normalized,
          cached: true,
          source: isFresh ? 'coingecko-live' : 'coingecko-stale-cache',
        };
      }
    }
  }

  try {
    return await fetchRadarFromNetwork(forceRefresh);
  } catch (err) {
    const stale = normalizeRadarResponse(readCache<RadarResponse>(RADAR_CACHE_KEY, true));
    if (stale) {
      return {
        ...stale,
        cached: true,
        source: 'coingecko-stale-cache',
      };
    }
    throw err;
  }
}

export async function fetchSectorTokens(
  categoryId: string,
  _solanaNative: boolean
): Promise<SectorToken[]> {
  // Always derive sector tokens instantaneously from the batched 250-token cache (0 API calls)
  const cached = normalizeRadarResponse(readCache<RadarResponse>(RADAR_CACHE_KEY, true));
  const match = cached?.sectors.find((s) => s.id === categoryId);
  if (match && match.topTokens.length > 0) {
    return match.topTokens;
  }

  const data = await fetchRadarData(false);
  const sector = data.sectors.find((s) => s.id === categoryId);
  return sector?.topTokens || [];
}

interface RawGeckoPool {
  id: string;
  attributes: {
    address: string;
    name: string;
    base_token_price_usd: string | null;
    reserve_in_usd: string | null;
    volume_usd?: { h24?: string };
    price_change_percentage?: { h24?: string; h1?: string };
    transactions?: { h24?: { buys?: number; sells?: number } };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
    base_token?: { data?: { id?: string } };
  };
}

interface RawGeckoIncluded {
  id: string;
  type: string;
  attributes?: {
    image_url?: string | null;
  };
}

const POOLS_CACHE_KEY = 'gt_trending_pools_v5';

async function fetchPoolsFromNetwork(): Promise<TrendingPoolsResponse> {
  const flightKey = 'gt_net_shared';
  const existing = inFlight.get(flightKey) as Promise<TrendingPoolsResponse> | undefined;
  if (existing) return existing;

  const task = (async (): Promise<TrendingPoolsResponse> => {
    try {
      try {
        const data = await withAutoRetry(() =>
          tryProxyJson<TrendingPoolsResponse>('/api/gt/trending')
        );
        writeCache(POOLS_CACHE_KEY, data, CACHE_TTL_MS, true);
        return data;
      } catch {
        const raw = await fetchDirectJson<{ data?: RawGeckoPool[]; included?: RawGeckoIncluded[] }>(
          GT_TRENDING_URL,
          'gt_trending_raw_v5',
          CACHE_TTL_MS,
          false
        );

        const includedMap = new Map<string, string>();
        if (Array.isArray(raw.included)) {
          for (const inc of raw.included) {
            if (inc.id && inc.attributes?.image_url) {
              const img = inc.attributes.image_url;
              if (img && !img.includes('missing.png')) {
                includedMap.set(inc.id, img);
              }
            }
          }
        }

        const pools: TrendingPool[] = (raw.data || []).slice(0, 10).map((item) => {
          const attr = item.attributes;
          const buys = Number(attr.transactions?.h24?.buys || 0);
          const sells = Number(attr.transactions?.h24?.sells || 0);
          const dexRaw = item.relationships?.dex?.data?.id || 'solana-dex';
          const baseTokenId = item.relationships?.base_token?.data?.id;
          const imageUrl = baseTokenId ? includedMap.get(baseTokenId) : undefined;

          return {
            id: item.id,
            address: attr.address,
            name: attr.name,
            dex: dexRaw.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
            baseTokenPriceUsd: Number(attr.base_token_price_usd || 0),
            volume24hUsd: Number(attr.volume_usd?.h24 || 0),
            reserveUsd: Number(attr.reserve_in_usd || 0),
            priceChange24h: Number(attr.price_change_percentage?.h24 || 0),
            priceChange1h: Number(attr.price_change_percentage?.h1 || 0),
            txns24h: buys + sells,
            poolUrl: `https://www.geckoterminal.com/solana/pools/${encodeURIComponent(attr.address)}`,
            imageUrl,
          };
        });

        const payload: TrendingPoolsResponse = {
          pools,
          updatedAt: new Date().toISOString(),
          cached: false,
        };
        writeCache(POOLS_CACHE_KEY, payload, CACHE_TTL_MS, true);
        return payload;
      }
    } finally {
      inFlight.delete(flightKey);
    }
  })();

  inFlight.set(flightKey, task);
  return task;
}

export async function fetchTrendingPools(
  forceRefresh = false,
  onBackgroundUpdate?: (fresh: TrendingPoolsResponse) => void
): Promise<TrendingPoolsResponse> {
  if (!forceRefresh) {
    const rec = readCacheRecord<TrendingPoolsResponse>(POOLS_CACHE_KEY);
    if (rec?.value) {
      const now = Date.now();
      const isFresh = rec.expiresAt > now;
      const isUsableStale = !isFresh && now - (rec.fetchedAt || 0) < MAX_STALE_AGE_MS;

      if (isFresh || isUsableStale) {
        const shouldBgRefresh = !isFresh || now - (rec.fetchedAt || 0) > BACKGROUND_REFRESH_AGE_MS;
        if (shouldBgRefresh && onBackgroundUpdate) {
          fetchPoolsFromNetwork()
            .then((fresh) => {
              onBackgroundUpdate(fresh);
            })
            .catch(() => {
              // Silent background refresh
            });
        }
        return { ...rec.value, cached: true };
      }
    }
  }

  try {
    return await fetchPoolsFromNetwork();
  } catch (err) {
    const stale = readCache<TrendingPoolsResponse>(POOLS_CACHE_KEY, true);
    if (stale) return { ...stale, cached: true };
    throw err;
  }
}
