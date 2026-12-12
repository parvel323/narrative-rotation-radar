# Demo Video Script — Narrative Rotation Radar (Under 3 Minutes)

**Target length:** ~2 minutes 20 seconds  
**Tone:** Objective, crisp, data-focused (no financial advice, no price predictions, no buy/sell language)

---

### [0:00 – 0:25] Hook & Problem
- **Visual:** Start on the full **Narrative Rotation Radar** dashboard (`1440px` desktop view) showing the live Bubble Radar and Today's Rotation card.
- **Voiceover:**  
  "Every day on Solana, liquidity rotates fast between narratives—memes, AI agents, DePIN, real-world assets, DeFi, gaming, and liquid staking. Tracking individual tokens doesn't show the bigger picture: which sectors are actually seeing inflows or outflows right now? This is **Narrative Rotation Radar**, built for the CoinGecko × Superteam hackathon."

### [0:25 – 1:05] Interactive Solana Sector Radar
- **Visual:** Hover over several sector bubbles (`Solana Memes`, `AI Agents`, `DePIN`, `Liquid Staking`). Toggle **Market Cap ↔ 24h Volume**, then toggle **24h ↔ 7d**, and briefly switch to **Matrix** view and back to **Radar**.
- **Voiceover:**  
  "Here in the Sector Radar, each bubble represents a Solana narrative category sourced from CoinGecko's `/coins/categories/list` and `/coins/categories` endpoints. Bubble size scales dynamically by Solana market cap or 24h trading volume, and color shows net flow—emerald for positive momentum, crimson for outflows. You can switch between 24-hour and 7-day windows, or switch to the Matrix table view for an exact numerical breakdown."

### [1:05 – 1:40] Solana Token Drilldown
- **Visual:** Click on `AI Agents` or `DePIN` in the Radar, scroll smoothly to **Top Solana Tokens**, type a query into the search filter, sort by `24h Volume`, and click **Load Top 50**.
- **Voiceover:**  
  "Because categories like AI Agents, DePIN, and RWA span multiple blockchains, our proxy indexes Solana SPL tokens using CoinGecko's `/coins/list?include_platform=true` and `solana-ecosystem` endpoints so cross-chain narratives are filtered strictly to Solana tokens. Clicking any sector opens its constituent Solana tokens with live spot price, 24-hour and 7-day change, 24-hour volume, and market cap."

### [1:40 – 2:10] Today's Rotation PNG Export, Share on X & Onchain DEX Pulse
- **Visual:** Scroll up to **Today's Rotation**, click **Download PNG**, open the downloaded 1200×675 PNG image briefly, point out the **Share on X** button, and scroll down to **Solana Onchain DEX Pulse**.
- **Voiceover:**  
  "On the right, Today's Rotation highlights the top three inflow and top three outflow sectors. One click exports a 1200-by-675 PNG card formatted for X with CoinGecko attribution and watermark, alongside a prefilled Share on X link. Below the token table, the Solana Onchain DEX Pulse streams trending Solana pools and liquidity data from GeckoTerminal."

### [2:10 – 2:25] Security Architecture & Closing
- **Visual:** Brief flash of `worker/src/index.ts` or architecture overview + footer (`Data only. Not financial advice.`).
- **Voiceover:**  
  "To keep the `COINGECKO_API_KEY` completely secret, the static frontend talks to a Cloudflare Worker proxy with edge caching and per-IP rate limiting. Narrative Rotation Radar—data only, not financial advice. Thanks for watching."
