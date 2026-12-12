import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  RadarResponse,
  SectorToken,
  TrendingPool,
  TrendingPoolsResponse,
} from './src/types/radar.ts';
import {
  buildRadarFromMarkets,
  type RawMarketCoin as ClassifierMarketCoin,
} from './src/utils/sectorClassifier.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const COINGECKO_API_KEY = (process.env.COINGECKO_API_KEY || '').trim();
let resolvedTier = (process.env.COINGECKO_API_TIER || 'demo').toLowerCase() === 'pro' ? 'pro' : 'demo';
function getCgBaseUrl(): string {
  return resolvedTier === 'pro' && COINGECKO_API_KEY
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3';
}
const GT_BASE_URL = 'https://api.geckoterminal.com/api/v2';

interface SectorDefinition {
  id: string;
  label: string;
  shortLabel: string;
  solanaNative: boolean;
  description: string;
}

const TARGET_SECTORS: SectorDefinition[] = [
  {
    id: 'solana-meme-coins',
    label: 'Solana Memes',
    shortLabel: 'Solana Memes',
    solanaNative: true,
    description: 'Solana-native meme tokens and community coins.',
  },
  {
    id: 'pump-fun',
    label: 'Pump.fun',
    shortLabel: 'Pump.fun',
    solanaNative: true,
    description: 'Tokens launched through the Pump.fun Solana ecosystem.',
  },
  {
    id: 'ai-agents',
    label: 'AI Agents',
    shortLabel: 'AI Agents',
    solanaNative: false,
    description: 'Autonomous AI agent protocols and tokens filtered to Solana.',
  },
  {
    id: 'ai-meme-coins',
    label: 'AI Memes',
    shortLabel: 'AI Memes',
    solanaNative: false,
    description: 'AI-themed meme tokens filtered to Solana.',
  },
  {
    id: 'depin',
    label: 'DePIN',
    shortLabel: 'DePIN',
    solanaNative: false,
    description: 'Decentralized physical infrastructure networks on Solana.',
  },
  {
    id: 'real-world-assets-rwa',
    label: 'RWA',
    shortLabel: 'RWA',
    solanaNative: false,
    description: 'Tokenized real-world assets and yields on Solana.',
  },
  {
    id: 'decentralized-finance-defi',
    label: 'Solana DeFi',
    shortLabel: 'Solana DeFi',
    solanaNative: false,
    description: 'Lending, liquidity, and yield protocols on Solana.',
  },
  {
    id: 'liquid-staking-tokens',
    label: 'Liquid Staking',
    shortLabel: 'Liquid Staking',
    solanaNative: false,
    description: 'Liquid staked SOL derivatives and staking tokens.',
  },
  {
    id: 'gaming',
    label: 'Gaming',
    shortLabel: 'Gaming',
    solanaNative: false,
    description: 'Web3 gaming and metaverse tokens on Solana.',
  },
  {
    id: 'decentralized-perpetuals',
    label: 'Perpetuals',
    shortLabel: 'Perpetuals',
    solanaNative: false,
    description: 'Onchain perpetual futures venues on Solana.',
  },
];

// Exclude multi-chain stablecoins and wrapped BTC/ETH/LINK from cross-chain narrative totals
const EXCLUDED_CROSSCHAIN_IDS = new Set([
  'tether',
  'usd-coin',
  'usds',
  'dai',
  'first-digital-usd',
  'paypal-usd',
  'global-dollar',
  'ethena-usde',
  'wrapped-bitcoin',
  'coinbase-wrapped-btc',
  'wrapped-ether',
  'weth',
  'staked-ether',
  'chainlink',
]);

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  updatedAt: string;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 90;

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const clientIp =
    (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const entry = rateLimitMap.get(clientIp);
  if (!entry || entry.resetAt <= now) {
    rateLimitMap.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    res.status(429).json({
      error: 'Rate limit exceeded. Please wait a moment before refreshing.',
    });
    return;
  }
  entry.count += 1;
  next();
}

const DISK_CACHE_PATH = '/tmp/narrative-radar-cache-v4.json';

function hydrateDiskCache(): void {
  try {
    if (!fs.existsSync(DISK_CACHE_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(DISK_CACHE_PATH, 'utf8')) as Record<string, CacheEntry<unknown>>;
    for (const [k, v] of Object.entries(raw)) {
      if (v && typeof v === 'object' && 'value' in v) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore corrupt temp cache
  }
}

function persistDiskCache(): void {
  try {
    const obj: Record<string, CacheEntry<unknown>> = {};
    for (const [k, v] of memoryCache.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(DISK_CACHE_PATH, JSON.stringify(obj), 'utf8');
  } catch {
    // Ignore write failure in read-only runtimes
  }
}

hydrateDiskCache();

function getCached<T>(key: string, allowStale = false): CacheEntry<T> | null {
  const hit = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!hit) return null;
  if (allowStale || hit.expiresAt > Date.now()) {
    return hit;
  }
  return null;
}

function setCached<T>(key: string, value: T, ttlMs: number): CacheEntry<T> {
  const entry: CacheEntry<T> = {
    value,
    expiresAt: Date.now() + ttlMs,
    updatedAt: new Date().toISOString(),
  };
  memoryCache.set(key, entry);
  persistDiskCache();
  return entry;
}

function getCoinGeckoHeaders(tierOverride?: 'pro' | 'demo' | 'public'): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'NarrativeRotationRadar/1.0',
  };
  const tier = tierOverride || (COINGECKO_API_KEY ? resolvedTier : 'public');
  if (COINGECKO_API_KEY && tier !== 'public') {
    if (tier === 'pro') {
      headers['x-cg-pro-api-key'] = COINGECKO_API_KEY;
    } else {
      headers['x-cg-demo-api-key'] = COINGECKO_API_KEY;
    }
  }
  return headers;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRY_BACKOFF_MS = [1500, 3000, 5000];

async function fetchJsonWithRetry<T>(
  url: string,
  headers: Record<string, string>,
  retries = 3
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      const response = await fetch(url, { headers });
      if (response.ok) {
        return (await response.json()) as T;
      }
      if ((response.status === 429 || response.status >= 500) && attempt < retries) {
        const retryAfterSec = Number(response.headers.get('retry-after') || '0');
        const fallbackDelay = RETRY_BACKOFF_MS[attempt] ?? 5000;
        const delayMs =
          retryAfterSec > 0 ? Math.min(retryAfterSec * 1000, 8000) : fallbackDelay;
        attempt += 1;
        await sleep(delayMs);
        continue;
      }
      const text = await response.text().catch(() => '');
      throw new Error(`Upstream HTTP ${response.status}: ${text.slice(0, 180)}`);
    } catch (err) {
      if (attempt < retries) {
        const delayMs = RETRY_BACKOFF_MS[attempt] ?? 5000;
        attempt += 1;
        await sleep(delayMs);
        continue;
      }
      throw err;
    }
  }
}

async function fetchCoinGeckoCached<T>(
  cacheKey: string,
  cgPath: string,
  ttlMs: number,
  retries = 2
): Promise<T> {
  const fresh = getCached<T>(cacheKey);
  if (fresh) return fresh.value;

  const existing = inFlightRequests.get(cacheKey) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = (async () => {
    try {
      let url = `${getCgBaseUrl()}${cgPath}`;
      let data: T;
      try {
        data = await fetchJsonWithRetry<T>(url, getCoinGeckoHeaders(), retries);
      } catch (err) {
        const msg = (err as Error).message || '';
        if (COINGECKO_API_KEY && msg.includes('10010')) {
          resolvedTier = 'pro';
          url = `${getCgBaseUrl()}${cgPath}`;
          data = await fetchJsonWithRetry<T>(url, getCoinGeckoHeaders('pro'), retries);
        } else if (COINGECKO_API_KEY && (msg.includes('10011') || msg.includes('401'))) {
          resolvedTier = 'demo';
          url = `https://api.coingecko.com/api/v3${cgPath}`;
          data = await fetchJsonWithRetry<T>(url, getCoinGeckoHeaders('public'), retries);
        } else {
          throw err;
        }
      }
      setCached(cacheKey, data, ttlMs);
      return data;
    } catch (err) {
      const stale = getCached<T>(cacheKey, true);
      if (stale) return stale.value;
      throw err;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

interface RawCategoryListItem {
  category_id: string;
  name: string;
}

interface RawCategoryStats {
  id: string;
  name: string;
  market_cap: number | null;
  market_cap_change_24h: number | null;
  volume_24h: number | null;
}

interface RawCoinListItem {
  id: string;
  symbol: string;
  name: string;
  platforms?: Record<string, string>;
}

interface RawMarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  total_volume: number | null;
  price_change_percentage_1h_in_currency?: number | null;
  price_change_percentage_24h: number | null;
  price_change_percentage_24h_in_currency?: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  price_change_percentage_14d_in_currency?: number | null;
  price_change_percentage_30d_in_currency?: number | null;
  price_change_percentage_1y_in_currency?: number | null;
}

function nullableFinite(val: number | null | undefined): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function toSectorToken(coin: RawMarketCoin): SectorToken {
  return {
    id: coin.id,
    symbol: (coin.symbol || '').toUpperCase(),
    name: coin.name,
    image: coin.image || '',
    currentPrice: Number(coin.current_price || 0),
    marketCap: Number(coin.market_cap || 0),
    volume24h: Number(coin.total_volume || 0),
    change1h: nullableFinite(coin.price_change_percentage_1h_in_currency),
    change24h: nullableFinite(coin.price_change_percentage_24h_in_currency ?? coin.price_change_percentage_24h),
    change7d: nullableFinite(coin.price_change_percentage_7d_in_currency),
    change14d: nullableFinite(coin.price_change_percentage_14d_in_currency),
    change30d: nullableFinite(coin.price_change_percentage_30d_in_currency),
    change1y: nullableFinite(coin.price_change_percentage_1y_in_currency),
    marketCapRank: coin.market_cap_rank ?? null,
  };
}

type ChangeField = 'change1h' | 'change24h' | 'change7d' | 'change14d' | 'change30d' | 'change1y';

function computeWeightedChange(tokens: SectorToken[], key: ChangeField): number | null {
  const valid = tokens.filter((t) => {
    const v = t[key];
    return v !== null && Number.isFinite(v);
  });
  if (valid.length === 0) return null;
  const totalMc = valid.reduce((sum, t) => sum + (t.marketCap > 0 ? t.marketCap : 0), 0);
  if (totalMc > 0) {
    return valid.reduce((sum, t) => sum + (t[key] as number) * (t.marketCap / totalMc), 0);
  }
  return valid.reduce((sum, t) => sum + (t[key] as number), 0) / valid.length;
}

async function getSolanaCoinIdSet(): Promise<Set<string>> {
  const cacheKey = 'solana-platform-ids';
  const fresh = getCached<string[]>(cacheKey);
  if (fresh) return new Set(fresh.value);

  const ids = new Set<string>(['solana']);
  try {
    const coinList = await fetchCoinGeckoCached<RawCoinListItem[]>(
      'cg:coins:list:platforms',
      '/coins/list?include_platform=true',
      6 * 60 * 60 * 1000,
      0
    );
    for (const c of coinList) {
      if (c.platforms && typeof c.platforms.solana === 'string' && c.platforms.solana.length > 0) {
        ids.add(c.id);
      }
    }
  } catch {
    // Continue with solana-ecosystem fallback if list hits rate limit
  }

  if (!COINGECKO_API_KEY) await sleep(350);

  try {
    const ecoPage1 = await fetchCoinGeckoCached<RawMarketCoin[]>(
      'cg:markets:solana-ecosystem:p1',
      '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&price_change_percentage=1h,24h,7d,14d,30d,1y',
      15 * 60 * 1000,
      0
    );
    for (const c of ecoPage1) {
      ids.add(c.id);
    }
  } catch {
    // Keep already indexed IDs
  }

  if (ids.size > 1) {
    setCached(cacheKey, Array.from(ids), 6 * 60 * 60 * 1000);
  }
  return ids;
}

async function buildRadarData(forceRefresh = false): Promise<RadarResponse> {
  const cacheKey = 'radar:aggregate';
  if (!forceRefresh) {
    const fresh = getCached<RadarResponse>(cacheKey);
    if (fresh) {
      return { ...fresh.value, cached: true };
    }
  }

  const inFlightKey = 'build-radar';
  const existing = inFlightRequests.get(inFlightKey) as Promise<RadarResponse> | undefined;
  if (existing) return existing;

  const task = (async (): Promise<RadarResponse> => {
    try {
      const marketCacheKey = 'cg:solana-ecosystem:250:v5';
      let rawCoins: ClassifierMarketCoin[];

      if (!forceRefresh) {
        const cachedMarkets = getCached<ClassifierMarketCoin[]>(marketCacheKey);
        if (cachedMarkets && cachedMarkets.value.length > 0) {
          rawCoins = cachedMarkets.value;
        } else {
          rawCoins = await fetchCoinGeckoCached<ClassifierMarketCoin[]>(
            marketCacheKey,
            '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&sparkline=false&price_change_percentage=1h,24h,7d,14d,30d,1y',
            5 * 60 * 1000,
            3
          );
        }
      } else {
        rawCoins = await fetchJsonWithRetry<ClassifierMarketCoin[]>(
          `${getCgBaseUrl()}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&sparkline=false&price_change_percentage=1h,24h,7d,14d,30d,1y`,
          getCoinGeckoHeaders(),
          3
        );
        setCached(marketCacheKey, rawCoins, 5 * 60 * 1000);
      }

      if (!Array.isArray(rawCoins) || rawCoins.length === 0) {
        throw new Error('No Solana ecosystem data returned by CoinGecko API.');
      }

      const payload = buildRadarFromMarkets(rawCoins, new Date().toISOString());
      if (payload.sectors.length === 0) {
        throw new Error('No Solana sector data could be derived from CoinGecko.');
      }

      setCached(cacheKey, payload, 5 * 60 * 1000);
      return payload;
    } catch (err) {
      const stale = getCached<RadarResponse>(cacheKey, true);
      if (stale) {
        return {
          ...stale.value,
          cached: true,
          source: 'coingecko-stale-cache',
        };
      }
      throw err;
    } finally {
      inFlightRequests.delete(inFlightKey);
    }
  })();

  inFlightRequests.set(inFlightKey, task);
  return task;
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

async function getTrendingPools(): Promise<TrendingPoolsResponse> {
  const cacheKey = 'gt:solana:trending';
  const fresh = getCached<TrendingPoolsResponse>(cacheKey);
  if (fresh) return { ...fresh.value, cached: true };

  const inFlight = inFlightRequests.get(cacheKey) as Promise<TrendingPoolsResponse> | undefined;
  if (inFlight) return inFlight;

  const task = (async (): Promise<TrendingPoolsResponse> => {
    try {
      const raw = await fetchJsonWithRetry<{ data?: RawGeckoPool[]; included?: RawGeckoIncluded[] }>(
        `${GT_BASE_URL}/networks/solana/trending_pools?page=1&include=base_token,quote_token`,
        { Accept: 'application/json', 'User-Agent': 'NarrativeRotationRadar/1.0' }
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
      setCached(cacheKey, payload, 3 * 60 * 1000);
      return payload;
    } catch (err) {
      const stale = getCached<TrendingPoolsResponse>(cacheKey, true);
      if (stale) return { ...stale.value, cached: true };
      throw err;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, task);
  return task;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api', rateLimitMiddleware);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(COINGECKO_API_KEY),
      tier: COINGECKO_API_KEY ? resolvedTier : 'public',
    });
  });

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = req.query.url as string;
    if (!rawUrl || typeof rawUrl !== 'string') {
      return res.status(400).send('Missing url parameter');
    }
    try {
      const parsed = new URL(rawUrl);
      const allowedHosts = [
        'coin-images.coingecko.com',
        'assets.coingecko.com',
        'unavatar.io',
        'pbs.twimg.com',
        'raw.githubusercontent.com',
      ];
      if (!allowedHosts.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`))) {
        return res.status(403).send('Forbidden host');
      }

      const imgRes = await fetch(rawUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NarrativeRotationRadar/1.0)',
        },
      });
      if (!imgRes.ok) {
        return res.status(imgRes.status).send('Upstream image error');
      }

      const contentType = imgRes.headers.get('content-type') || 'image/png';
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(500).send('Proxy error');
    }
  });

  app.get('/api/cg/categories/list', async (_req, res) => {
    try {
      const data = await fetchCoinGeckoCached(
        'cg:categories:list',
        '/coins/categories/list',
        6 * 60 * 60 * 1000
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/cg/categories', async (_req, res) => {
    try {
      const data = await fetchCoinGeckoCached(
        'cg:categories:stats',
        '/coins/categories',
        10 * 60 * 1000
      );
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/cg/coins/markets', async (req, res) => {
    const category = String(req.query.category || 'solana-ecosystem').trim();
    if (!/^[a-z0-9-]+$/.test(category)) {
      res.status(400).json({ error: 'Invalid category parameter.' });
      return;
    }
    const perPage = Math.min(Math.max(Number(req.query.per_page || 50), 1), 250);
    const page = Math.min(Math.max(Number(req.query.page || 1), 1), 10);

    try {
      const filterSolana = req.query.solana_only === 'true';
      if (page === 1 && perPage <= 50) {
        const cachedRadar = getCached<RadarResponse>('radar:aggregate');
        const matchedSector = cachedRadar?.value?.sectors?.find((s) => s.id === category);
        if (matchedSector && Array.isArray(matchedSector.topTokens) && matchedSector.topTokens.length > 0) {
          res.setHeader('Cache-Control', 'public, max-age=180');
          res.json(matchedSector.topTokens.slice(0, perPage));
          return;
        }
      }

      const raw = await fetchCoinGeckoCached<RawMarketCoin[]>(
        `cg:markets:${category}:p${page}:pp${perPage}:v4`,
        `/coins/markets?vs_currency=usd&category=${encodeURIComponent(category)}&order=market_cap_desc&per_page=${perPage}&page=${page}&price_change_percentage=1h,24h,7d,14d,30d,1y`,
        5 * 60 * 1000,
        3
      );

      let result = raw;
      if (filterSolana && category !== 'solana-meme-coins' && category !== 'pump-fun') {
        const solanaIds = await getSolanaCoinIdSet();
        const filtered = raw.filter((c) => solanaIds.has(c.id) && !EXCLUDED_CROSSCHAIN_IDS.has(c.id));
        result = filtered.length > 0 ? filtered : raw.filter((c) => !EXCLUDED_CROSSCHAIN_IDS.has(c.id));
      }

      res.setHeader('Cache-Control', 'public, max-age=180');
      res.json(result.map(toSectorToken));
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/radar', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const data = await buildRadarData(force);
      res.setHeader('Cache-Control', 'public, max-age=180');
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/gt/trending', async (_req, res) => {
    try {
      const data = await getTrendingPools();
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  if (!IS_PROD && fs.existsSync(path.join(__dirname, 'vite.config.ts'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Narrative Rotation Radar server listening on http://0.0.0.0:${PORT}`);
    // Pre-warm radar cache gently in background
    buildRadarData(false).catch(() => {});
  });
}

startServer();
