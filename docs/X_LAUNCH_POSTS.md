# 3 Launch Posts for X

All posts follow strict data-only rules: no financial advice, no price predictions, and no buy/sell language.

---

## Post 1 — Launch Announcement
Which Solana sectors are seeing inflows today—Memes, AI Agents, DePIN, RWA, or Liquid Staking?

I built **Narrative Rotation Radar** for the @coingecko × @SuperteamEarn hackathon to track daily Solana narrative flows in one view:
• Interactive sector bubble map (24h / 7d, Market Cap / Volume)
• Solana-filtered token drilldowns
• 1-click PNG snapshot for X
• Live Solana DEX pulse via GeckoTerminal

Data: CoinGecko | Data only. Not financial advice.
[ADD LIVE LINK]

---

## Post 2 — Product Feature Highlight (Attach Downloaded PNG Card)
Built a 1-click "Today's Rotation" PNG card generator into **Narrative Rotation Radar**.

Instead of screenshotting spreadsheets, you can track the top 3 inflow and top 3 outflow Solana narratives over 24h or 7d, inspect the underlying SPL tokens behind each move, and export a clean 1200×675 snapshot straight from the dashboard.

Powered by @coingecko API + @GeckoTerminal Solana pools.
Data only. Not financial advice.
[ADD LIVE LINK]

---

## Post 3 — Builder / Architecture Note
How **Narrative Rotation Radar** isolates Solana narratives cleanly using the @coingecko API:

1. Discovers category IDs via `/coins/categories/list`
2. Indexes Solana SPL tokens via `/coins/list?include_platform=true`
3. Filters cross-chain themes (AI Agents, DePIN, RWA, DeFi, Gaming) down to Solana tokens on `/coins/markets`
4. Proxies every request through a Cloudflare Worker with edge caching & rate limiting—zero API keys on the frontend.

Data only. Not financial advice.
[ADD GITHUB / LIVE LINK]
