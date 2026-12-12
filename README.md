# Narrative Rotation Radar

**Narrative Rotation Radar** is a Solana narrative and sector-flow dashboard built by **Pavel ([@IParvel56536](https://x.com/IParvel56536))** for the **CoinGecko × Superteam Solana Hackathon** (Track: **Long Tail: Analytics, Data & Media**).

It shows where capital is moving across Solana narratives, in USD, with timestamps in **UTC**.

**Live demo:** [https://narrative-rotation-radar.vercel.app](https://narrative-rotation-radar.vercel.app)

> Data only. Not financial advice.

## Overview

The dashboard reads one CoinGecko markets snapshot of the Solana ecosystem and one GeckoTerminal trending-pools feed, then groups those tokens into narrative sectors. Bubble size, tables, and the rotation card all use that same snapshot. Logos come from CoinGecko coin images and GeckoTerminal pool images.

## Key features

- **Overview.** Headline stats (sector count, combined market cap, combined 24h volume, timeframe leader), a live rotation sentence, and a sector market-share bar.
- **Radar.** Bubble map sized by Solana market cap or 24h volume, colored by inflow and outflow, with a market-breadth bar, a numeric table, and 1H / 24H / 7D / 14D / 30D / 1Y windows.
- **Rotation / Quadrant.** Short-window vs long-window scatter (1H vs 24H, 24H vs 7D, 7D vs 30D, 30D vs 1Y) plus a Top 3 inflow / Top 3 outflow card.
- **Tokens.** Click a sector to inspect its Solana tokens: price, window change, 24h volume, and market cap, with search and column sorting.
- **On-chain DEX Pulse.** Top trending Solana pools from GeckoTerminal: venue, price, 24h volume, reserves, and transaction count.
- **PNG share card.** One-click export of the rotation card, with CoinGecko attribution and `Narrative Rotation Radar by @IParvel56536`.
- **Midnight, Dark, and Light themes.** The welcome screen stays dark. Light mode uses light surfaces, dark text, and higher-contrast status pills.

## Data sources

Market data and token logos are **CoinGecko and GeckoTerminal only**. The browser never receives `COINGECKO_API_KEY`.

On mount, `App.tsx` starts exactly two requests in parallel. Both are implemented in `src/services/radarApi.ts`. Opening a sector does not add a third markets call: the token table is read from the radar snapshot.

**Call 1 — CoinGecko Solana universe.** `fetchRadarData` asks the Express proxy for `GET /api/radar` (optional `?refresh=1`). If the proxy is down, the browser calls this URL directly:

```
GET https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&sparkline=false&price_change_percentage=1h,24h,7d,14d,30d,1y
```

That is `CG_SOLANA_BATCH_URL`. The proxy serves the same markets query. With `COINGECKO_API_TIER=pro` and a server key it uses `https://pro-api.coingecko.com/api/v3` and `x-cg-pro-api-key`. The demo tier uses `https://api.coingecko.com/api/v3` and `x-cg-demo-api-key`. With no key, the public host is used and no key header is sent. `buildRadarFromMarkets` in `src/utils/sectorClassifier.ts` turns that one payload into every sector.

**Call 2 — GeckoTerminal DEX pulse.** `fetchTrendingPools` asks the proxy for `GET /api/gt/trending`. If the proxy is down, the browser calls:

```
GET https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?page=1&include=base_token,quote_token
```

That is `GT_TRENDING_URL`. The UI keeps the first 10 pools. Pool links point at `https://www.geckoterminal.com/solana/pools/{address}`.

PNG export may load CoinGecko images through `GET /api/image-proxy`, limited to `coin-images.coingecko.com` and `assets.coingecko.com` (plus the creator avatar hosts). That path is for images only.

### Caching

**Browser** (`src/services/radarApi.ts`):

- Memory cache plus `localStorage` keys prefixed with `nrr_cache_v5:`.
- Fresh TTL: **5 minutes**.
- Silent background refresh when a hit is older than **90 seconds**.
- On failure, a cached payload can still be shown for up to **24 hours**.
- Identical in-flight requests are deduped. Transient network and rate-limit errors retry after 1.5s, 3s, and 5s.

**Express proxy** (`server.ts`):

- In-memory cache, also written to `/tmp/narrative-radar-cache-v4.json`.
- Solana ecosystem markets and the radar aggregate: **5 minutes**.
- GeckoTerminal trending pools: **3 minutes**.
- `Cache-Control: public, max-age=180` on `/api/radar`.
- A stale server entry is returned if CoinGecko or GeckoTerminal fails.

## Solana narrative methodology

Sectors are not taken from a separate category market-cap feed. They are computed from the top 250 coins in CoinGecko’s `solana-ecosystem` category.

1. Drop base and bridged majors from sector math: SOL, wrapped SOL, major stablecoins, wrapped BTC/ETH, and the other ids listed in `EXCLUDED_FROM_SECTORS_IDS` / `EXCLUDED_STABLE_SYMBOLS`. SOL can still appear on the price ticker.
2. Match the remaining coins to ten sectors with curated CoinGecko ids, tickers, and a few name keywords in `SECTOR_MATCHERS`:

| Sector | CoinGecko id used as the sector key | Scope label |
| --- | --- | --- |
| Solana Memes | `solana-meme-coins` | Solana-native list |
| Pump.fun | `pump-fun` | Solana-native list |
| AI Agents | `ai-agents` | Matched inside the Solana universe |
| AI Memes | `ai-meme-coins` | Matched inside the Solana universe |
| DePIN | `depin` | Matched inside the Solana universe |
| RWA | `real-world-assets-rwa` | Matched inside the Solana universe |
| Solana DeFi | `decentralized-finance-defi` | Matched inside the Solana universe |
| Liquid Staking | `liquid-staking-tokens` | Matched inside the Solana universe |
| Gaming | `gaming` | Matched inside the Solana universe |
| Perpetuals | `decentralized-perpetuals` | Matched inside the Solana universe |

3. A coin can land in more than one sector when it matches more than one list.
4. Sector market cap is the sum of matched market caps. 24h volume is the sum of matched volumes.
5. The 1H, 24H, 7D, 14D, 30D, and 1Y sector change is the **market-cap-weighted average** of constituent price changes. If those market caps are zero, the change is a simple average.
6. The anomaly filter (on by default) drops extreme prints before that average is recomputed in the UI. Thresholds live on each window in `TIMEFRAMES` inside `src/utils/formatters.ts` (for example, 24H drops changes above +500% or below -95%).

## Tech stack

- React 19, TypeScript, Vite, Tailwind CSS 4
- Express proxy (`server.ts`) for local development and any Node host
- Optional Cloudflare Worker in `worker/` (its `/api/radar` handler is a separate, older category aggregator and is not what the Vite app uses today)
- Lucide icons

## Local development

```bash
npm install
cp .env.example .env
npm run dev
```

The app is served at `http://localhost:3000`. `COINGECKO_API_KEY` is optional. Leave `VITE_API_BASE_URL` empty to use the built-in `/api` proxy.

```bash
npm run lint    # tsc --noEmit
npm run build   # vite build
```

Keep API keys in `.env` or in the host’s secret store. `.gitignore` ignores `.env*` and still allows `.env.example` to be committed. Do not prefix the CoinGecko key with `VITE_`.
