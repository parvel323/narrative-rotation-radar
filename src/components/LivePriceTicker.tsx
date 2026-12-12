import { useMemo, useState } from 'react';
import type { SectorData, SectorToken, TimeframeWindow } from '../types/radar';
import { formatSignedPct, formatTokenPrice, getChangeKey } from '../utils/formatters';

interface LivePriceTickerProps {
  sectors: SectorData[];
  featuredTokens?: SectorToken[];
  timeframe: TimeframeWindow;
}

export function LivePriceTicker({ sectors, featuredTokens, timeframe }: LivePriceTickerProps) {
  const tokens = useMemo(() => {
    const changeKey = getChangeKey(timeframe);
    const list: Array<{
      id: string;
      name: string;
      symbol: string;
      image?: string;
      currentPrice: number;
      change: number | null;
      volume24h: number;
    }> = [];

    const EXCLUDED_SYMBOLS = new Set([
      'usdc', 'usdt', 'paxg', 'xaut', 'spyx', 'usdh', 'pyusd', 'cash', 'eurc',
      'weth', 'wbtc', 'solar', 'stsol', 'jitosol', 'bsol', 'msol', 'usd', 'eur', 'btc', 'eth',
      'usds', 'usde', 'usd1', 'usdg', 'ousd', 'usdgo', 'eurcv', 'wsol'
    ]);

    const EXCLUDED_NAMES = [
      'usd coin', 'tether', 'pax gold', 'tether gold', 'wrapped', 'staked sol', 'jito staked sol',
      'bnsol', 'marinade staked sol', 'etf', 'stock', 'gold', 'silver', 'shares'
    ];

    const pushCandidate = (t: SectorToken) => {
      const sym = t.symbol.toLowerCase();
      const name = t.name.toLowerCase();

      if (EXCLUDED_SYMBOLS.has(sym)) return;
      if (EXCLUDED_NAMES.some((ex) => name.includes(ex))) return;

      if (!list.some((existing) => existing.id === t.id)) {
        list.push({
          id: t.id,
          name: t.name,
          symbol: t.symbol,
          image: t.image,
          currentPrice: t.currentPrice,
          change: t[changeKey] ?? t.change24h ?? null,
          volume24h: t.volume24h ?? 0,
        });
      }
    };

    if (Array.isArray(featuredTokens)) {
      for (const t of featuredTokens) {
        pushCandidate(t);
      }
    }

    for (const sec of sectors) {
      if (Array.isArray(sec.topTokens)) {
        for (const t of sec.topTokens) {
          pushCandidate(t);
        }
      }
    }

    const REQUIRED_SYMBOLS = ['sol', 'jup', 'bonk', 'wif', 'jto', 'pyth', 'ray', 'render'];

    list.sort((a, b) => b.volume24h - a.volume24h);

    const finalTokens: typeof list = [];
    const addedIds = new Set<string>();

    for (const reqSym of REQUIRED_SYMBOLS) {
      const found = list.find((t) => t.symbol.toLowerCase() === reqSym && !addedIds.has(t.id));
      if (found) {
        finalTokens.push(found);
        addedIds.add(found.id);
      }
    }

    for (const t of list) {
      if (finalTokens.length >= 20) break;
      if (!addedIds.has(t.id)) {
        finalTokens.push(t);
        addedIds.add(t.id);
      }
    }

    return finalTokens;
  }, [sectors, timeframe]);

  if (tokens.length === 0) {
    return (
      <div className="flex h-9 w-full items-center justify-center bg-[var(--bg-subtle)] font-mono text-[11px] text-[#8A8F98]">
        Indexing live Solana token prices from CoinGecko...
      </div>
    );
  }

function TickerTokenLogo({ symbol, image }: { symbol: string; image?: string }) {
  const [failed, setFailed] = useState(false);

  if (!image || failed) {
    return (
      <div className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#27272A] text-[9px] font-semibold text-white shrink-0 border border-white/10">
        {symbol.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={image}
      alt={symbol}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-[18px] w-[18px] rounded-full object-cover bg-[#18181B] shrink-0 border border-white/10"
    />
  );
}

// Inside LivePriceTicker:
  // Duplicate list once to ensure smooth endless seamless CSS ticker loop with zero gap
  const loopTokens = [...tokens, ...tokens];

  return (
    <div
      aria-label="Live Solana token price ticker"
      className="relative flex h-9 w-full items-center overflow-hidden bg-[var(--bg-subtle)] select-none border-b border-[rgba(255,255,255,0.06)]"
    >
      <div className="animate-ticker">
        {loopTokens.map((t, idx) => {
          const positive = t.change !== null && t.change >= 0;
          return (
            <div
              key={`${t.id}-${idx}`}
              className="inline-flex items-center gap-2 px-3 font-mono text-[12px] tabular-nums shrink-0"
              style={{ alignItems: 'center', height: '36px' }}
            >
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[6px] border border-[rgba(255,255,255,0.07)] bg-[rgba(255,255,255,0.02)] hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.05)] transition-colors">
                <TickerTokenLogo symbol={t.symbol} image={t.image} />
                <span className="font-semibold text-white tracking-tight">{t.symbol.toUpperCase()}</span>
                <span className="font-mono text-[#D4D4D8]">{formatTokenPrice(t.currentPrice)}</span>
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold border ${
                    t.change === null
                      ? 'bg-white/5 text-[#8A8F98] border-white/10'
                      : positive
                      ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30 shadow-[0_0_8px_rgba(16,185,129,0.15)]'
                      : 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30 shadow-[0_0_8px_rgba(239,68,68,0.15)]'
                  }`}
                >
                  {formatSignedPct(t.change, 1)}
                </span>
              </div>
              <span className="h-3.5 w-px bg-white/10 ml-1" aria-hidden="true" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
