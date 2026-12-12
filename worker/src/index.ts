export interface Env {
  COINGECKO_API_KEY?: string;
  COINGECKO_API_TIER?: string;
  ALLOWED_ORIGINS?: string;
}

interface SectorDefinition {
  id: string;
  label: string;
  shortLabel: string;
  solanaNative: boolean;
  description: string;
}

const TARGET_SECTORS: SectorDefinition[] = [
  { id: 'solana-meme-coins', label: 'Solana Memes', shortLabel: 'Solana Memes', solanaNative: true, description: 'Solana-native meme tokens and community coins.' },
  { id: 'pump-fun', label: 'Pump.fun', shortLabel: 'Pump.fun', solanaNative: true, description: 'Tokens launched through the Pump.fun Solana ecosystem.' },
  { id: 'ai-agents', label: 'AI Agents', shortLabel: 'AI Agents', solanaNative: false, description: 'Autonomous AI agent protocols and tokens filtered to Solana.' },
  { id: 'ai-meme-coins', label: 'AI Memes', shortLabel: 'AI Memes', solanaNative: false, description: 'AI-themed meme tokens filtered to Solana.' },
  { id: 'depin', label: 'DePIN', shortLabel: 'DePIN', solanaNative: false, description: 'Decentralized physical infrastructure networks on Solana.' },
  { id: 'real-world-assets-rwa', label: 'RWA', shortLabel: 'RWA', solanaNative: false, description: 'Tokenized real-world assets and yields on Solana.' },
  { id: 'decentralized-finance-defi', label: 'Solana DeFi', shortLabel: 'Solana DeFi', solanaNative: false, description: 'Lending, liquidity, and yield protocols on Solana.' },
  { id: 'liquid-staking-tokens', label: 'Liquid Staking', shortLabel: 'Liquid Staking', solanaNative: false, description: 'Liquid staked SOL derivatives and staking tokens.' },
  { id: 'gaming', label: 'Gaming', shortLabel: 'Gaming', solanaNative: false, description: 'Web3 gaming and metaverse tokens on Solana.' },
  { id: 'decentralized-perpetuals', label: 'Perpetuals', shortLabel: 'Perpetuals', solanaNative: false, description: 'Onchain perpetual futures venues on Solana.' },
];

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

// Lightweight per-isolate rate limit map (complemented by Cloudflare WAF/Rate Limiting rules in production)
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipRateLimits.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipRateLimits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 60) return false;
  entry.count += 1;
  return true;
}

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let allowOrigin = '*';
  if (allowed.length > 0) {
    allowOrigin = allowed.includes(origin) ? origin : allowed[0];
  } else if (origin) {
    allowOrigin = origin;
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function getCgConfig(env: Env, forcePro = false): { baseUrl: string; headers: Record<string, string> } {
  const key = (env.COINGECKO_API_KEY || '').trim();
  const isPro = (forcePro || (env.COINGECKO_API_TIER || 'demo').toLowerCase() === 'pro') && Boolean(key);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'NarrativeRotationRadarWorker/1.0',
  };
  if (key) {
    headers[isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = key;
  }
  return {
    baseUrl: isPro ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3',
    headers,
  };
}

async function fetchCg(env: Env, pathAndQuery: string, retries = 2): Promise<Response> {
  const primary = getCgConfig(env, false);
  let res = await fetch(`${primary.baseUrl}${pathAndQuery}`, { headers: primary.headers });
  if (res.status === 400 && env.COINGECKO_API_KEY) {
    const clonedText = await res.clone().text().catch(() => '');
    if (clonedText.includes('10010')) {
      const proCfg = getCgConfig(env, true);
      res = await fetch(`${proCfg.baseUrl}${pathAndQuery}`, { headers: proCfg.headers });
    }
  }
  let attempt = 0;
  while (res.status === 429 && attempt < retries) {
    const retryAfter = Number(res.headers.get('retry-after') || '0');
    const delayMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : 1500 * (attempt + 1);
    await new Promise((r) => setTimeout(r, delayMs));
    attempt += 1;
    const cfg = getCgConfig(env, res.url.includes('pro-api.coingecko.com'));
    res = await fetch(`${cfg.baseUrl}${pathAndQuery}`, { headers: cfg.headers });
  }
  return res;
}

async function fetchWithEdgeCache<T>(
  cacheKeyUrl: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<{ data: T; cached: boolean }> {
  const cache = caches.default;
  const cacheReq = new Request(cacheKeyUrl, { method: 'GET' });
  const hit = await cache.match(cacheReq);
  if (hit) {
    return { data: (await hit.json()) as T, cached: true };
  }
  const data = await fetcher();
  const cacheRes = new Response(JSON.stringify(data), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${ttlSeconds}`,
    },
  });
  await cache.put(cacheReq, cacheRes);
  return { data, cached: false };
}

type ChangeField = 'change1h' | 'change24h' | 'change7d' | 'change14d' | 'change30d' | 'change1y';

function nullableFinite(val: number | null | undefined): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function computeWeightedChange(
  tokens: Array<{ marketCap: number } & Record<ChangeField, number | null>>,
  key: ChangeField
): number | null {
  const valid = tokens.filter((t) => t[key] !== null && Number.isFinite(t[key]));
  if (valid.length === 0) return null;
  const totalMc = valid.reduce((sum, t) => sum + (t.marketCap > 0 ? t.marketCap : 0), 0);
  if (totalMc > 0) {
    return valid.reduce((sum, t) => sum + (t[key] as number) * (t.marketCap / totalMc), 0);
  }
  return valid.reduce((sum, t) => sum + (t[key] as number), 0) / valid.length;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'GET') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(clientIp)) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const url = new URL(request.url);

    const jsonResponse = (body: unknown, status = 200, maxAge = 180) =>
      new Response(JSON.stringify(body), {
        status,
        headers: {
          ...cors,
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${maxAge}`,
        },
      });

    try {
      if (url.pathname === '/api/health') {
        return jsonResponse({ ok: true, hasApiKey: Boolean(env.COINGECKO_API_KEY) }, 200, 30);
      }

      if (url.pathname === '/api/cg/categories/list') {
        const { data } = await fetchWithEdgeCache(
          'https://cache.internal/cg/categories/list',
          3600,
          async () => {
            const res = await fetchCg(env, '/coins/categories/list');
            if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
            return res.json();
          }
        );
        return jsonResponse(data, 200, 3600);
      }

      if (url.pathname === '/api/cg/categories') {
        const { data } = await fetchWithEdgeCache(
          'https://cache.internal/cg/categories',
          300,
          async () => {
            const res = await fetchCg(env, '/coins/categories');
            if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
            return res.json();
          }
        );
        return jsonResponse(data, 200, 300);
      }

      if (url.pathname === '/api/cg/coins/markets') {
        const category = (url.searchParams.get('category') || 'solana-ecosystem').trim();
        if (!/^[a-z0-9-]+$/.test(category)) {
          return jsonResponse({ error: 'Invalid category parameter' }, 400, 0);
        }
        const perPage = Math.min(Math.max(Number(url.searchParams.get('per_page') || 50), 1), 250);
        const page = Math.min(Math.max(Number(url.searchParams.get('page') || 1), 1), 10);
        const solanaOnly = url.searchParams.get('solana_only') === 'true';

        const { data } = await fetchWithEdgeCache(
          `https://cache.internal/cg/markets/v2/${category}/${page}/${perPage}/${solanaOnly}`,
          300,
          async () => {
            const res = await fetchCg(
              env,
              `/coins/markets?vs_currency=usd&category=${encodeURIComponent(category)}&order=market_cap_desc&per_page=${perPage}&page=${page}&price_change_percentage=1h,24h,7d,14d,30d,1y`
            );
            if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
            let rawCoins = (await res.json()) as Array<any>;

            if (solanaOnly && category !== 'solana-meme-coins' && category !== 'pump-fun') {
              const [coinListRes, ecoRes] = await Promise.all([
                fetchCg(env, '/coins/list?include_platform=true'),
                fetchCg(
                  env,
                  '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1'
                ),
              ]);
              const solIds = new Set<string>(['solana']);
              if (coinListRes.ok) {
                const allCoins = (await coinListRes.json()) as Array<{ id: string; platforms?: Record<string, string> }>;
                for (const c of allCoins) {
                  if (c.platforms?.solana) solIds.add(c.id);
                }
              }
              if (ecoRes.ok) {
                const eco = (await ecoRes.json()) as Array<{ id: string }>;
                for (const c of eco) solIds.add(c.id);
              }
              const solFiltered = rawCoins.filter((c) => solIds.has(c.id) && !EXCLUDED_CROSSCHAIN_IDS.has(c.id));
              rawCoins = solFiltered.length > 0 ? solFiltered : rawCoins.filter((c) => !EXCLUDED_CROSSCHAIN_IDS.has(c.id));
            }

            return rawCoins.map((c) => ({
              id: c.id,
              symbol: String(c.symbol || '').toUpperCase(),
              name: c.name,
              image: c.image || '',
              currentPrice: Number(c.current_price || 0),
              marketCap: Number(c.market_cap || 0),
              volume24h: Number(c.total_volume || 0),
              change1h: nullableFinite(c.price_change_percentage_1h_in_currency),
              change24h: nullableFinite(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h),
              change7d: nullableFinite(c.price_change_percentage_7d_in_currency),
              change14d: nullableFinite(c.price_change_percentage_14d_in_currency),
              change30d: nullableFinite(c.price_change_percentage_30d_in_currency),
              change1y: nullableFinite(c.price_change_percentage_1y_in_currency),
              marketCapRank: c.market_cap_rank ?? null,
            }));
          }
        );
        return jsonResponse(data, 200, 300);
      }

      if (url.pathname === '/api/gt/trending') {
        const { data, cached } = await fetchWithEdgeCache(
          'https://cache.internal/gt/solana/trending',
          180,
          async () => {
            const res = await fetch('https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=1', {
              headers: { Accept: 'application/json', 'User-Agent': 'NarrativeRotationRadarWorker/1.0' },
            });
            if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
            const raw = (await res.json()) as { data?: any[] };
            return {
              pools: (raw.data || []).slice(0, 10).map((item) => {
                const attr = item.attributes;
                const buys = Number(attr.transactions?.h24?.buys || 0);
                const sells = Number(attr.transactions?.h24?.sells || 0);
                const dexRaw = item.relationships?.dex?.data?.id || 'solana-dex';
                return {
                  id: item.id,
                  address: attr.address,
                  name: attr.name,
                  dex: dexRaw.replace(/-/g, ' ').replace(/\b\w/g, (m: string) => m.toUpperCase()),
                  baseTokenPriceUsd: Number(attr.base_token_price_usd || 0),
                  volume24hUsd: Number(attr.volume_usd?.h24 || 0),
                  reserveUsd: Number(attr.reserve_in_usd || 0),
                  priceChange24h: Number(attr.price_change_percentage?.h24 || 0),
                  priceChange1h: Number(attr.price_change_percentage?.h1 || 0),
                  txns24h: buys + sells,
                  poolUrl: `https://www.geckoterminal.com/solana/pools/${encodeURIComponent(attr.address)}`,
                };
              }),
              updatedAt: new Date().toISOString(),
            };
          }
        );
        return jsonResponse({ ...(data as object), cached }, 200, 180);
      }

      if (url.pathname === '/api/radar') {
        const { data, cached } = await fetchWithEdgeCache(
          'https://cache.internal/radar/v4',
          300,
          async () => {
            const [catListRes, catStatsRes, coinListRes, ecoRes] = await Promise.all([
              fetchCg(env, '/coins/categories/list'),
              fetchCg(env, '/coins/categories'),
              fetchCg(env, '/coins/list?include_platform=true'),
              fetchCg(
                env,
                '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&price_change_percentage=1h,24h,7d,14d,30d,1y'
              ),
            ]);

            if (!catListRes.ok || !catStatsRes.ok) {
              throw new Error('Failed to fetch CoinGecko categories');
            }

            const catList = (await catListRes.json()) as Array<{ category_id: string }>;
            const catStats = (await catStatsRes.json()) as Array<any>;
            const validIds = new Set(catList.map((c) => c.category_id));
            const statsMap = new Map(catStats.map((c) => [c.id, c]));

            const solanaIds = new Set<string>(['solana']);
            if (coinListRes.ok) {
              const allCoins = (await coinListRes.json()) as Array<{ id: string; platforms?: Record<string, string> }>;
              for (const c of allCoins) {
                if (c.platforms?.solana) solanaIds.add(c.id);
              }
            }
            if (ecoRes.ok) {
              const eco = (await ecoRes.json()) as Array<{ id: string }>;
              for (const c of eco) solanaIds.add(c.id);
            }

            const sectors = [];
            for (const def of TARGET_SECTORS) {
              if (!validIds.has(def.id)) continue;
              const stats = statsMap.get(def.id);
              const marketRes = await fetchCg(
                env,
                `/coins/markets?vs_currency=usd&category=${encodeURIComponent(def.id)}&order=market_cap_desc&per_page=50&page=1&price_change_percentage=1h,24h,7d,14d,30d,1y`
              );
              const rawCoins = marketRes.ok ? ((await marketRes.json()) as Array<any>) : [];
              const filtered = def.solanaNative
                ? rawCoins
                : rawCoins.filter((c) => solanaIds.has(c.id) && !EXCLUDED_CROSSCHAIN_IDS.has(c.id));
              const mapCoin = (c: any) => ({
                id: c.id,
                symbol: String(c.symbol || '').toUpperCase(),
                name: c.name,
                image: c.image || '',
                currentPrice: Number(c.current_price || 0),
                marketCap: Number(c.market_cap || 0),
                volume24h: Number(c.total_volume || 0),
                change1h: nullableFinite(c.price_change_percentage_1h_in_currency),
                change24h: nullableFinite(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h),
                change7d: nullableFinite(c.price_change_percentage_7d_in_currency),
                change14d: nullableFinite(c.price_change_percentage_14d_in_currency),
                change30d: nullableFinite(c.price_change_percentage_30d_in_currency),
                change1y: nullableFinite(c.price_change_percentage_1y_in_currency),
                marketCapRank: c.market_cap_rank ?? null,
              });

              let tokens = filtered
                .map(mapCoin)
                .filter((t) => t.currentPrice > 0)
                .sort((a, b) => b.marketCap - a.marketCap);

              let categoryFallback = false;
              if (tokens.length === 0 && rawCoins.length > 0) {
                tokens = rawCoins
                  .filter((c) => !EXCLUDED_CROSSCHAIN_IDS.has(c.id))
                  .map(mapCoin)
                  .filter((t) => t.currentPrice > 0)
                  .sort((a, b) => b.marketCap - a.marketCap);
                if (tokens.length > 0) categoryFallback = true;
              }

              const aggMc = tokens.reduce((s, t) => s + t.marketCap, 0);
              const aggVol = tokens.reduce((s, t) => s + t.volume24h, 0);
              const marketCap =
                tokens.length > 0
                  ? def.solanaNative && stats?.market_cap
                    ? Math.max(stats.market_cap, aggMc)
                    : aggMc
                  : Number(stats?.market_cap || 0);
              const volume24h =
                tokens.length > 0
                  ? def.solanaNative && stats?.volume_24h
                    ? Math.max(stats.volume_24h, aggVol)
                    : aggVol
                  : Number(stats?.volume_24h || 0);

              if (tokens.length === 0 && marketCap <= 0) continue;

              const change1h = tokens.length > 0 ? computeWeightedChange(tokens, 'change1h') : null;
              const change24h =
                tokens.length > 0
                  ? computeWeightedChange(tokens, 'change24h')
                  : nullableFinite(stats?.market_cap_change_24h);
              const change7d = tokens.length > 0 ? computeWeightedChange(tokens, 'change7d') : null;
              const change14d = tokens.length > 0 ? computeWeightedChange(tokens, 'change14d') : null;
              const change30d = tokens.length > 0 ? computeWeightedChange(tokens, 'change30d') : null;
              const change1y = tokens.length > 0 ? computeWeightedChange(tokens, 'change1y') : null;
              const topTokens = tokens.slice(0, 100);

              sectors.push({
                id: def.id,
                label: def.label,
                shortLabel: def.label,
                cgCategoryName: stats?.name || def.label,
                solanaNative: def.solanaNative,
                categoryFallback,
                description: def.description,
                marketCap,
                volume24h,
                change1h,
                change24h,
                change7d,
                change14d,
                change30d,
                change1y,
                tokenCount: topTokens.length,
                topTokens,
                globalMarketCap: Number(stats?.market_cap || marketCap),
                globalVolume24h: Number(stats?.volume_24h || volume24h),
                globalChange24h: nullableFinite(stats?.market_cap_change_24h) ?? change24h,
              });
            }

            return {
              sectors,
              discoveredCategoryCount: catList.length,
              solanaUniverseSize: solanaIds.size,
              updatedAt: new Date().toISOString(),
              source: 'coingecko-live',
            };
          }
        );

        return jsonResponse({ ...(data as object), cached }, 200, 300);
      }

      return jsonResponse({ error: 'Route not found' }, 404, 0);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 502, 0);
    }
  },
};
