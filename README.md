# Narrative Rotation Radar

**Narrative Rotation Radar** is a real-time Solana sector and narrative flow dashboard built for the **CoinGecko × Superteam Hackathon** (Track: Analytics, Data & Media).

It visualizes which Solana narratives are experiencing capital inflows and outflows across **Solana Memes, Pump.fun, BONK.fun, AI Agents, AI Memes, DePIN, RWA, Solana DeFi, Liquid Staking, Gaming, DEX & AMMs, and Perpetuals**, lets you drill into the underlying Solana tokens in every category, and generates a one-click PNG snapshot for sharing on X.

> **Data only. Not financial advice.**

---

## How CoinGecko API is used

Narrative Rotation Radar queries the CoinGecko API (v3) and GeckoTerminal API strictly through a server-side proxy (`server.ts` locally / `worker/src/index.ts` on Cloudflare Workers) so `COINGECKO_API_KEY` never touches browser code:

1. **Category Discovery (`/coins/categories/list`)**: Discovers and validates active CoinGecko category IDs (`solana-meme-coins`, `pump-fun`, `letsbonk-fun-ecosystem`, `ai-agents`, `ai-meme-coins`, `depin`, `real-world-assets-rwa`, `decentralized-finance-defi`, `liquid-staking-tokens`, `gaming`, `decentralized-exchange`, `decentralized-perpetuals`).
2. **Sector Aggregates (`/coins/categories`)**: Fetches category-level market cap, 24h volume, and 24h market-cap change metadata.
3. **Token-Level Markets & 7d Momentum (`/coins/markets?vs_currency=usd&category=<id>&price_change_percentage=24h,7d`)**: Retrieves constituent tokens with spot prices, 24h & 7d percentage changes, 24h trading volume, and market cap for both the **24h / 7d** radar toggle and the **Sector Token Inspector** table.
4. **Solana Onchain DEX Pulse (`api.geckoterminal.com/api/v2/networks/solana/trending_pools`)**: Streams trending Solana liquidity pools, DEX venue names (Raydium, PumpSwap, Orca, etc.), 24h pool volume, liquidity reserves, and transaction counts.

---

## How Solana is used

Cross-chain categories such as **AI Agents, DePIN, RWA, DeFi, Gaming, and Liquid Staking** contain assets from many blockchains on CoinGecko. To isolate **Solana-specific** capital rotation:

1. **Solana Asset Indexing (`/coins/list?include_platform=true` + `solana-ecosystem`)**: The backend proxy builds a verified index of Solana SPL tokens (tokens with a `platforms.solana` mint address plus the `solana-ecosystem` category).
2. **Solana-Filtered Sector Aggregation**: Every cross-chain narrative category is filtered down to its Solana-deployed tokens before calculating sector market cap, 24h volume, and market-cap-weighted **24h** and **7d** rotation percentages.
3. **Native Solana Launchpads & Memes**: Native Solana categories (`solana-meme-coins`, `pump-fun`, `letsbonk-fun-ecosystem`) are tracked directly alongside Solana-filtered narratives, paired with live onchain Solana DEX pool activity from GeckoTerminal.

---

## Features

- **Solana Sector Radar (Bubble Map & Matrix)**: Deterministic non-overlapping bubble radar where bubble size represents **Market Cap** or **24h Volume**, color encodes direction (**emerald inflow** vs **crimson outflow**), and a **24h / 7d** toggle updates all metrics smoothly. Includes a switchable **Matrix** table view.
- **Click-to-Inspect Solana Tokens**: Click any sector bubble or row to inspect its top Solana tokens (price, 24h %, 7d %, 24h volume, market cap) with live search, column sorting, and a **Load Top 50** drilldown.
- **Today's Rotation Card**: Automatically ranks the **Top 3 Inflow** and **Top 3 Outflow** Solana sectors, with one-click **Download PNG** (1200×675 Twitter-ready canvas render), **Share on X** prefilled post link, and **Copy Post**.
- **Attribution & Compliance**: Every card and exported image displays `"Narrative Rotation Radar by @IParvel56536"` and `"Data: CoinGecko"`, with `"Data only. Not financial advice."` in the footer.

---

## Setup & Deployment Steps

### 1. Local Development

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env
# Optionally add your CoinGecko Demo/Pro key in .env:
# COINGECKO_API_KEY="CG-..."
# COINGECKO_API_TIER="demo"

# Start Express proxy + Vite dev server on http://localhost:3000
npm run dev
```

### 2. Deploy the Cloudflare Worker Proxy (Keeps `COINGECKO_API_KEY` Secret)

```bash
cd worker
npm install

# Log in to Cloudflare
npx wrangler login

# Store your CoinGecko API key as an encrypted Worker secret
npx wrangler secret put COINGECKO_API_KEY

# Update ALLOWED_ORIGINS in worker/wrangler.toml to your GitHub Pages URL:
# ALLOWED_ORIGINS = "https://<your-github-username>.github.io"

# Deploy the Worker
npm run deploy
```

Copy the deployed Worker URL (for example, `https://narrative-rotation-radar-proxy.<subdomain>.workers.dev`).

### 3. Deploy the Frontend to GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. Open **Settings → Pages** in your GitHub repository and set **Source** to **GitHub Actions**.
3. Open **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_API_BASE_URL` = `https://narrative-rotation-radar-proxy.<subdomain>.workers.dev`
4. Trigger the **Deploy to GitHub Pages** workflow (or push a commit to `main`). The `.github/workflows/deploy.yml` workflow builds `dist/` with `VITE_BASE_PATH="./"` and publishes it to GitHub Pages.

---

## Screenshots

Save 2–4 captured screenshots from your live deployment into `docs/screenshots/` before hackathon submission:

1. **Solana Sector Radar (24h Inflow/Outflow Bubble Map)** — `docs/screenshots/01-sector-radar.png`
2. **Today's Rotation Card & Exported 1200×675 PNG** — `docs/screenshots/02-todays-rotation-png.png`
3. **Sector Token Inspector (Filtered Solana SPL Tokens)** — `docs/screenshots/03-sector-tokens.png`
4. **Solana Onchain DEX Pulse (GeckoTerminal Pools)** — `docs/screenshots/04-dex-pulse.png`
