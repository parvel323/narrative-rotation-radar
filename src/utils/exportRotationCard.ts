import type { SectorData, TimeframeWindow } from '../types/radar';
import { COINGECKO_BASE64_ICON } from '../components/CoinGeckoLogo';
import type { AppThemeId } from '../hooks/useTheme';
import {
  formatSignedPct,
  formatUsdCompact,
  formatUtcDate,
  getTimeframeMeta,
} from './formatters';

const CREATOR_AVATAR_URL = 'https://unavatar.io/x/IParvel56536';

const SOLANA_SVG_DATA =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 397 311" width="397" height="311"><defs><linearGradient id="g" x1="16.5" y1="292.9" x2="380.5" y2="18" gradientUnits="userSpaceOnUse"><stop stop-color="%239945FF"/><stop offset="0.5" stop-color="%238752F3"/><stop offset="1" stop-color="%2314F195"/></linearGradient></defs><path d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h313.7c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7zM64.6 3.8C67 1.4 70.3 0 73.8 0h313.7c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8zM332.4 120.8c-2.4-2.4-5.7-3.8-9.2-3.8H9.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h313.7c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z" fill="url(%23g)"/></svg>';

export interface RotationSlotItem {
  sector: SectorData;
  pct: number;
}

// Fallback CoinGecko images for top Solana tokens if a sector's topTokens array is sparse
const CANONICAL_COINGECKO_LOGOS: Record<string, string> = {
  raydium: 'https://coin-images.coingecko.com/coins/images/13928/small/raydium.png',
  'jupiter-exchange-solana': 'https://coin-images.coingecko.com/coins/images/34188/small/jup.png',
  orca: 'https://coin-images.coingecko.com/coins/images/17547/small/Orca_Logo.png',
  'jito-governance-token': 'https://coin-images.coingecko.com/coins/images/33228/small/jto.png',
  marinade: 'https://coin-images.coingecko.com/coins/images/17789/small/mnde.png',
  bonk: 'https://coin-images.coingecko.com/coins/images/28600/small/bonk.jpg',
  dogwifhat: 'https://coin-images.coingecko.com/coins/images/33566/small/dogwifhat.jpg',
  solana: 'https://coin-images.coingecko.com/coins/images/4128/small/solana.png',
  helium: 'https://coin-images.coingecko.com/coins/images/12602/small/helium.png',
  'render-token': 'https://coin-images.coingecko.com/coins/images/11636/small/rndr.png',
  'drift-protocol': 'https://coin-images.coingecko.com/coins/images/37626/small/drift.png',
  kamino: 'https://coin-images.coingecko.com/coins/images/37021/small/kmno.png',
  'ondo-finance': 'https://coin-images.coingecko.com/coins/images/26580/small/ondo.png',
};

// Default token lists for sectors to ensure 3 tokens always display
const DEFAULT_SECTOR_TOKENS: Record<string, Array<{ symbol: string; image: string }>> = {
  'decentralized-finance-defi': [
    { symbol: 'RAY', image: CANONICAL_COINGECKO_LOGOS.raydium },
    { symbol: 'JUP', image: CANONICAL_COINGECKO_LOGOS['jupiter-exchange-solana'] },
    { symbol: 'ORCA', image: CANONICAL_COINGECKO_LOGOS.orca },
  ],
  'solana-meme-coins': [
    { symbol: 'BONK', image: CANONICAL_COINGECKO_LOGOS.bonk },
    { symbol: 'WIF', image: CANONICAL_COINGECKO_LOGOS.dogwifhat },
    { symbol: 'SOL', image: CANONICAL_COINGECKO_LOGOS.solana },
  ],
  'liquid-staking-tokens': [
    { symbol: 'JTO', image: CANONICAL_COINGECKO_LOGOS['jito-governance-token'] },
    { symbol: 'MNDE', image: CANONICAL_COINGECKO_LOGOS.marinade },
    { symbol: 'SOL', image: CANONICAL_COINGECKO_LOGOS.solana },
  ],
  depin: [
    { symbol: 'RENDER', image: CANONICAL_COINGECKO_LOGOS['render-token'] },
    { symbol: 'HNT', image: CANONICAL_COINGECKO_LOGOS.helium },
    { symbol: 'SOL', image: CANONICAL_COINGECKO_LOGOS.solana },
  ],
  'decentralized-perpetuals': [
    { symbol: 'DRIFT', image: CANONICAL_COINGECKO_LOGOS['drift-protocol'] },
    { symbol: 'JUP', image: CANONICAL_COINGECKO_LOGOS['jupiter-exchange-solana'] },
    { symbol: 'KMNO', image: CANONICAL_COINGECKO_LOGOS.kamino },
  ],
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Robust image preloader for HTML5 Canvas.
 * Solves browser CORS cache collisions by:
 * 1. Trying fetch -> blob -> Data URL
 * 2. Falling back to the backend /api/image-proxy endpoint
 * 3. Falling back to direct Image with crossOrigin
 */
async function loadCorsImage(src: string, timeoutMs = 4000): Promise<HTMLImageElement | null> {
  if (!src) return null;

  const tryDirect = (url: string): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve(null);
        }
      }, timeoutMs);

      img.onload = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(img);
        }
      };
      img.onerror = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = url;
    });
  };

  // If already a data URL (e.g. COINGECKO_BASE64_ICON, SVG data), load directly
  if (src.startsWith('data:')) {
    return await tryDirect(src);
  }

  // 1. Try fetch Blob -> FileReader Data URL (bypasses browser canvas taint)
  const tryFetchBlob = async (url: string): Promise<HTMLImageElement | null> => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(url, { mode: 'cors', signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      return await tryDirect(dataUrl);
    } catch {
      return null;
    }
  };

  // Add cache buster to prevent cached non-CORS response collision
  const busterUrl = `${src}${src.includes('?') ? '&' : '?'}cors=1`;

  // Attempt 1: direct fetch with CORS mode
  let img = await tryFetchBlob(busterUrl);
  if (img) return img;

  // Attempt 2: proxy through server route
  try {
    const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(src)}`;
    img = await tryFetchBlob(proxyUrl);
    if (img) return img;
  } catch {
    // Continue to direct image fallback
  }

  // Attempt 3: direct new Image
  img = await tryDirect(busterUrl);
  if (img) return img;

  return null;
}

export async function downloadRotationCardPng(
  inflows: RotationSlotItem[],
  outflows: RotationSlotItem[],
  timeframe: TimeframeWindow,
  updatedAt: string,
  theme: AppThemeId = 'midnight'
): Promise<void> {
  // Collect all unique token image URLs to preload
  const tokenImgUrls = new Set<string>();

  const getTokensForSlot = (item: RotationSlotItem): Array<{ symbol: string; image?: string }> => {
    const fromSector = (item.sector.topTokens || [])
      .map((t) => ({ symbol: t.symbol, image: t.image }))
      .filter((t) => Boolean(t.image));
    if (fromSector.length >= 3) return fromSector.slice(0, 3);
    const defaults = DEFAULT_SECTOR_TOKENS[item.sector.id] || [];
    const combined: Array<{ symbol: string; image?: string }> = [...fromSector];
    for (const d of defaults) {
      if (combined.length >= 3) break;
      if (!combined.some((t) => t.symbol.toLowerCase() === d.symbol.toLowerCase())) {
        combined.push({
          symbol: d.symbol,
          image: d.image,
        });
      }
    }
    return combined.slice(0, 3);
  };

  const slotTokensMap = new Map<string, Array<{ symbol: string; image?: string }>>();

  [...inflows, ...outflows].forEach((item) => {
    if (item?.sector) {
      const tokens = getTokensForSlot(item);
      slotTokensMap.set(item.sector.id, tokens);
      tokens.forEach((t) => {
        if (t.image) tokenImgUrls.add(t.image);
      });
    }
  });

  const urlList = Array.from(tokenImgUrls);

  // Preload all assets in parallel
  const [avatarImg, cgLogoImg, solanaLogoImg, ...loadedTokens] = await Promise.all([
    loadCorsImage(CREATOR_AVATAR_URL),
    loadCorsImage(COINGECKO_BASE64_ICON),
    loadCorsImage(SOLANA_SVG_DATA),
    ...urlList.map((url) => loadCorsImage(url)),
  ]);

  const tokenImgMap = new Map<string, HTMLImageElement>();
  urlList.forEach((url, i) => {
    const loaded = loadedTokens[i];
    if (loaded && loaded.naturalWidth > 0) {
      tokenImgMap.set(url, loaded);
    }
  });

  const tfMeta = getTimeframeMeta(timeframe);

  // Flagship Institutional 2400 x 1350 Canvas (16:9 2x Retina)
  const width = 2400;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isLight = theme === 'light';

  // Palette tokens
  const pageBg = isLight ? '#F8FAFC' : '#070913';
  const cardBgStart = isLight ? 'rgba(255, 255, 255, 0.98)' : 'rgba(20, 25, 40, 0.88)';
  const cardBgEnd = isLight ? 'rgba(241, 245, 249, 0.95)' : 'rgba(11, 14, 23, 0.94)';
  const borderHairline = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
  const textPrimary = isLight ? '#0F172A' : '#F8FAFC';
  const textMuted = isLight ? '#64748B' : '#8A8F98';
  const emeraldAccent = isLight ? '#047857' : '#10B981';
  const coralAccent = isLight ? '#B91C1C' : '#EF4444';
  const amberAccent = isLight ? '#B45309' : '#F5B841';

  // 1. Page Background & Ambient Glow
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, width, height);

  if (!isLight) {
    // Subtle top-center radial ambient glow
    const ambientGlow = ctx.createRadialGradient(width / 2, 0, 0, width / 2, 0, 1000);
    ambientGlow.addColorStop(0, 'rgba(30, 41, 59, 0.35)');
    ambientGlow.addColorStop(0.5, 'rgba(15, 23, 42, 0.18)');
    ambientGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = ambientGlow;
    ctx.fillRect(0, 0, width, height);

    // Soft Solana purple wash top-left
    const solanaPurpleGlow = ctx.createRadialGradient(200, 100, 0, 200, 100, 600);
    solanaPurpleGlow.addColorStop(0, 'rgba(153, 69, 255, 0.12)');
    solanaPurpleGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = solanaPurpleGlow;
    ctx.fillRect(0, 0, width, height);

    // Soft Solana mint wash top-right
    const solanaMintGlow = ctx.createRadialGradient(width - 200, 100, 0, width - 200, 100, 600);
    solanaMintGlow.addColorStop(0, 'rgba(20, 241, 149, 0.08)');
    solanaMintGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = solanaMintGlow;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Main Outer Container with Hairline Border
  const outerPad = 50;
  const containerW = width - outerPad * 2;
  const containerH = height - outerPad * 2;

  ctx.save();
  ctx.strokeStyle = borderHairline;
  ctx.lineWidth = 1;
  roundRect(ctx, outerPad, outerPad, containerW, containerH, 20);
  ctx.stroke();
  ctx.restore();

  // 3. Header Section
  const headerX = outerPad + 40;
  const headerY = outerPad + 42;

  // Category Kicker
  ctx.fillStyle = amberAccent;
  ctx.font = '700 16px "Inter", system-ui, sans-serif';
  ctx.fillText(`SOLANA SECTOR ROTATION  ·  ${tfMeta.label.toUpperCase()} SNAPSHOT`, headerX, headerY + 20);

  // Bold Main Title
  ctx.fillStyle = textPrimary;
  ctx.font = '700 42px "Inter", system-ui, sans-serif';
  ctx.fillText(`Where capital is moving ${tfMeta.storyNoun}`, headerX, headerY + 70);

  // Header Right Badges
  const dateStr = formatUtcDate(updatedAt) || 'LIVE UTC';
  const rightEdge = width - outerPad - 40;

  // Window badge (e.g. "24H WINDOW")
  const windowLabel = `${tfMeta.label.toUpperCase()} WINDOW`;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  const windowW = ctx.measureText(windowLabel).width + 30;
  const windowH = 40;
  const windowX = rightEdge - windowW;
  const windowY = headerY + 30;

  ctx.fillStyle = 'rgba(245, 184, 65, 0.12)';
  roundRect(ctx, windowX, windowY, windowW, windowH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 184, 65, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, windowX, windowY, windowW, windowH, 8);
  ctx.stroke();

  ctx.fillStyle = amberAccent;
  ctx.textAlign = 'center';
  ctx.fillText(windowLabel, windowX + windowW / 2, windowY + 25);
  ctx.textAlign = 'left';

  // Live status badge
  const liveLabel = `LIVE · ${dateStr.toUpperCase()}`;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  const liveW = ctx.measureText(liveLabel).width + 42;
  const liveH = 40;
  const liveX = windowX - liveW - 14;
  const liveY = headerY + 30;

  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  roundRect(ctx, liveX, liveY, liveW, liveH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, liveX, liveY, liveW, liveH, 8);
  ctx.stroke();

  // Green pulsating live dot
  ctx.fillStyle = emeraldAccent;
  ctx.beginPath();
  ctx.arc(liveX + 18, liveY + 20, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = emeraldAccent;
  ctx.fillText(liveLabel, liveX + 30, liveY + 25);

  // Divider under header
  ctx.strokeStyle = borderHairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(headerX, headerY + 104);
  ctx.lineTo(rightEdge, headerY + 104);
  ctx.stroke();

  // 4. Two Balanced Columns of Elevated Sector Cards
  const colGap = 40;
  const colW = (containerW - 80 - colGap) / 2;
  const leftColX = headerX;
  const rightColX = headerX + colW + colGap;
  const bodyStartY = headerY + 130;

  const renderColumn = (
    title: string,
    items: RotationSlotItem[],
    startX: number,
    accentColor: string,
    isInflow: boolean
  ) => {
    // Column Header with semantic dot & indicator icon
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(startX + 10, bodyStartY + 14, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 20px "Inter", system-ui, sans-serif';
    ctx.fillText(title.toUpperCase(), startX + 26, bodyStartY + 21);

    const maxAbs = Math.max(1, ...items.map((it) => Math.abs(it.pct || 0)));
    const cardH = 260;
    const cardGap = 24;
    const cardStartY = bodyStartY + 45;

    [0, 1, 2].forEach((idx) => {
      const item = items[idx];
      const cardY = cardStartY + idx * (cardH + cardGap);

      // Elevated Card Background Gradient
      const cardGrad = ctx.createLinearGradient(startX, cardY, startX, cardY + cardH);
      cardGrad.addColorStop(0, cardBgStart);
      cardGrad.addColorStop(1, cardBgEnd);
      ctx.fillStyle = cardGrad;
      roundRect(ctx, startX, cardY, colW, cardH, 16);
      ctx.fill();

      // Hairline Card Border
      ctx.strokeStyle = borderHairline;
      ctx.lineWidth = 1;
      roundRect(ctx, startX, cardY, colW, cardH, 16);
      ctx.stroke();

      // Top-edge light catch
      ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.07)';
      ctx.beginPath();
      ctx.moveTo(startX + 16, cardY + 1);
      ctx.lineTo(startX + colW - 16, cardY + 1);
      ctx.stroke();

      // Left Accent Edge
      ctx.fillStyle = accentColor;
      roundRect(ctx, startX, cardY + 20, 4.5, cardH - 40, 2.5);
      ctx.fill();

      if (!item) {
        // Holding slot
        ctx.fillStyle = textMuted;
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillText(`0${idx + 1}`, startX + 32, cardY + 54);

        ctx.font = '600 24px "Inter", system-ui, sans-serif';
        ctx.fillText('Holding Steady', startX + 75, cardY + 56);

        ctx.font = '400 15px "JetBrains Mono", monospace';
        ctx.fillText(isInflow ? 'No additional positive inflow' : '—', startX + 32, cardY + 120);

        ctx.fillStyle = isLight ? '#E2E8F0' : 'rgba(255, 255, 255, 0.05)';
        roundRect(ctx, startX + 32, cardY + 200, colW - 64, 8, 4);
        ctx.fill();
        return;
      }

      // --- TOP ROW ---
      // Rank Pill
      const rankX = startX + 30;
      const rankY = cardY + 30;
      ctx.fillStyle = isLight ? '#E2E8F0' : 'rgba(255, 255, 255, 0.06)';
      roundRect(ctx, rankX, rankY, 38, 30, 6);
      ctx.fill();
      ctx.fillStyle = textMuted;
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`0${idx + 1}`, rankX + 19, rankY + 20);
      ctx.textAlign = 'left';

      // Top 3 CoinGecko Token Logos Cluster
      const sectorTokens = slotTokensMap.get(item.sector.id) || [];
      const logoR = 19;
      let logosStartX = rankX + 54;

      sectorTokens.forEach((tk, tIdx) => {
        const cx = logosStartX + tIdx * 28 + logoR;
        const cy = rankY + 15;
        const logoImg = tk.image ? tokenImgMap.get(tk.image) : null;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, logoR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        if (logoImg && logoImg.naturalWidth > 0) {
          ctx.drawImage(logoImg, cx - logoR, cy - logoR, logoR * 2, logoR * 2);
        } else {
          ctx.fillStyle = isLight ? '#CBD5E1' : '#1E293B';
          ctx.fillRect(cx - logoR, cy - logoR, logoR * 2, logoR * 2);
          ctx.fillStyle = isLight ? '#0F172A' : '#FFFFFF';
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tk.symbol.slice(0, 2).toUpperCase(), cx, cy);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
        }
        ctx.restore();

        // Crisp border ring around each token circle for clean overlapping
        ctx.strokeStyle = isLight ? '#FFFFFF' : '#0B0F19';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, logoR, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Sector Name
      const nameX = logosStartX + (sectorTokens.length > 0 ? (sectorTokens.length - 1) * 28 + logoR * 2 + 16 : 0);
      ctx.fillStyle = textPrimary;
      ctx.font = '700 28px "Inter", system-ui, sans-serif';
      ctx.fillText(item.sector.label, nameX, rankY + 24);

      // High-contrast Percentage Pill Badge on the right
      const pctStr = formatSignedPct(item.pct, 2);
      ctx.font = '700 20px "JetBrains Mono", monospace';
      const pctW = ctx.measureText(pctStr).width + 32;
      const pctH = 44;
      const pctX = startX + colW - 30 - pctW;
      const pctY = cardY + 24;

      ctx.fillStyle = isInflow ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)';
      roundRect(ctx, pctX, pctY, pctW, pctH, 8);
      ctx.fill();

      ctx.strokeStyle = isInflow ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 1;
      roundRect(ctx, pctX, pctY, pctW, pctH, 8);
      ctx.stroke();

      ctx.fillStyle = accentColor;
      ctx.textAlign = 'center';
      ctx.fillText(pctStr, pctX + pctW / 2, pctY + 28);
      ctx.textAlign = 'left';

      // --- MIDDLE ROW: Monospace Metrics ---
      const metricsY = cardY + 120;
      ctx.font = '500 17px "JetBrains Mono", monospace';

      // Volume
      ctx.fillStyle = textMuted;
      ctx.fillText('24H VOL ', startX + 32, metricsY);
      const volPrefixW = ctx.measureText('24H VOL ').width;
      ctx.fillStyle = textPrimary;
      ctx.fillText(formatUsdCompact(item.sector.volume24h), startX + 32 + volPrefixW, metricsY);
      const volValW = ctx.measureText(formatUsdCompact(item.sector.volume24h)).width;

      // Divider dot
      ctx.fillStyle = textMuted;
      const dot1X = startX + 32 + volPrefixW + volValW + 16;
      ctx.fillText('·', dot1X, metricsY);

      // Market Cap
      ctx.fillText(' MC ', dot1X + 10, metricsY);
      const mcPrefixW = ctx.measureText(' MC ').width;
      ctx.fillStyle = textPrimary;
      ctx.fillText(formatUsdCompact(item.sector.marketCap), dot1X + 10 + mcPrefixW, metricsY);
      const mcValW = ctx.measureText(formatUsdCompact(item.sector.marketCap)).width;

      // Token count: compute from sector's actual loaded CoinGecko tokens array; omit if 0
      const loadedTokenCount = Array.isArray(item.sector.topTokens) ? item.sector.topTokens.length : 0;
      const totalTokens = Math.max(loadedTokenCount, item.sector.tokenCount || 0);
      if (totalTokens > 0) {
        const dot2X = dot1X + 10 + mcPrefixW + mcValW + 16;
        ctx.fillStyle = textMuted;
        ctx.fillText('·', dot2X, metricsY);
        ctx.fillText(' TOKENS ', dot2X + 10, metricsY);
        const tokensPrefixW = ctx.measureText(' TOKENS ').width;
        ctx.fillStyle = textPrimary;
        ctx.fillText(`${totalTokens} INDEXED`, dot2X + 10 + tokensPrefixW, metricsY);
      }

      // --- BOTTOM ROW: Proportional Flow Bar ---
      const barTrackX = startX + 32;
      const barTrackY = cardY + 195;
      const barTrackW = colW - 64;
      const barTrackH = 10;

      ctx.fillStyle = isLight ? '#E2E8F0' : 'rgba(255, 255, 255, 0.08)';
      roundRect(ctx, barTrackX, barTrackY, barTrackW, barTrackH, 5);
      ctx.fill();

      const ratio = Math.min(1, Math.max(0.08, Math.abs(item.pct) / maxAbs));
      const fillW = Math.max(16, barTrackW * ratio);

      const barGrad = ctx.createLinearGradient(barTrackX, 0, barTrackX + fillW, 0);
      if (isInflow) {
        barGrad.addColorStop(0, '#059669');
        barGrad.addColorStop(0.5, '#10B981');
        barGrad.addColorStop(1, '#34D399');
      } else {
        barGrad.addColorStop(0, '#DC2626');
        barGrad.addColorStop(0.5, '#EF4444');
        barGrad.addColorStop(1, '#F87171');
      }

      ctx.fillStyle = barGrad;
      roundRect(ctx, barTrackX, barTrackY, fillW, barTrackH, 5);
      ctx.fill();
    });
  };

  renderColumn('Top 3 Inflow Sectors', inflows, leftColX, emeraldAccent, true);
  renderColumn('Top 3 Outflow Sectors', outflows, rightColX, coralAccent, false);

  // 5. Clean, Flagship Footer (NO Duplicates, Full Aspect Ratio Logos)
  const footerDividerY = height - outerPad - 75;
  ctx.strokeStyle = borderHairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(headerX, footerDividerY);
  ctx.lineTo(rightEdge, footerDividerY);
  ctx.stroke();

  const footerY = footerDividerY + 46;

  // Left side: "Narrative Rotation Radar by" + Pavel avatar + "Pavel"
  const prefixText = 'Narrative Rotation Radar by';
  ctx.fillStyle = textMuted;
  ctx.font = '500 18px "Inter", system-ui, sans-serif';
  ctx.fillText(prefixText, headerX, footerY);

  const prefixW = ctx.measureText(prefixText).width;
  const avatarR = 17;
  const avatarCx = headerX + prefixW + 16 + avatarR;
  const avatarCy = footerY - 6;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatarImg && avatarImg.naturalWidth > 0) {
    ctx.drawImage(avatarImg, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  } else {
    ctx.fillStyle = isLight ? '#E2E8F0' : '#1F2937';
    ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    ctx.fillStyle = textPrimary;
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', avatarCx, avatarCy);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  // Subtle gold accent ring around Pavel's avatar
  ctx.strokeStyle = amberAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.stroke();

  const authorNameX = avatarCx + avatarR + 10;
  ctx.fillStyle = textPrimary;
  ctx.font = '700 19px "Inter", system-ui, sans-serif';
  ctx.fillText('Pavel', authorNameX, footerY);

  // Right side: Single clean attribution row
  // "Data: [CoinGecko Logo] CoinGecko API · [Solana Logo] Solana · Not financial advice"
  ctx.font = '500 17px "Inter", system-ui, sans-serif';

  const disclaimerText = '·  Not financial advice';
  const disclaimerW = ctx.measureText(disclaimerText).width;

  const solanaText = 'Solana';
  const solanaTextW = ctx.measureText(solanaText).width;
  const solanaLogoW = 20;
  const solanaLogoH = 16;

  const dotSolana = '· ';
  const dotSolanaW = ctx.measureText(dotSolana).width;

  const cgText = 'CoinGecko API';
  const cgTextW = ctx.measureText(cgText).width;
  const cgLogoSize = 20;

  const dataPrefix = 'Data: ';
  const dataPrefixW = ctx.measureText(dataPrefix).width;

  const totalRightW =
    dataPrefixW +
    cgLogoSize +
    8 +
    cgTextW +
    14 +
    dotSolanaW +
    solanaLogoW +
    8 +
    solanaTextW +
    14 +
    disclaimerW;

  let curX = rightEdge - totalRightW;

  // "Data: "
  ctx.fillStyle = textMuted;
  ctx.fillText(dataPrefix, curX, footerY);
  curX += dataPrefixW;

  // CoinGecko Logo (Crisp full un-clipped circular badge, 1:1 aspect ratio)
  const cgR = cgLogoSize / 2;
  const cgCx = curX + cgR;
  const cgCy = footerY - 6;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cgCx, cgCy, cgR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = isLight ? '#F8FAFC' : '#0D131F';
  ctx.fillRect(cgCx - cgR, cgCy - cgR, cgLogoSize, cgLogoSize);

  if (cgLogoImg && cgLogoImg.naturalWidth > 0) {
    ctx.drawImage(cgLogoImg, cgCx - cgR, cgCy - cgR, cgLogoSize, cgLogoSize);
  } else {
    ctx.fillStyle = '#8DC63F';
    ctx.fillRect(cgCx - cgR, cgCy - cgR, cgLogoSize, cgLogoSize);
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(141, 198, 63, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cgCx, cgCy, cgR, 0, Math.PI * 2);
  ctx.stroke();

  curX += cgLogoSize + 8;

  // "CoinGecko API"
  ctx.fillStyle = '#8DC63F';
  ctx.font = '700 17px "Inter", system-ui, sans-serif';
  ctx.fillText(cgText, curX, footerY);
  curX += cgTextW + 14;

  // "· "
  ctx.fillStyle = textMuted;
  ctx.font = '500 17px "Inter", system-ui, sans-serif';
  ctx.fillText(dotSolana, curX, footerY);
  curX += dotSolanaW;

  // Solana Logo (Crisp gradient stripes aligned with text center)
  if (solanaLogoImg && solanaLogoImg.naturalWidth > 0) {
    ctx.drawImage(solanaLogoImg, curX, footerY - 6 - solanaLogoH / 2, solanaLogoW, solanaLogoH);
  }
  curX += solanaLogoW + 8;

  // "Solana"
  ctx.fillStyle = textPrimary;
  ctx.font = '700 17px "Inter", system-ui, sans-serif';
  ctx.fillText(solanaText, curX, footerY);
  curX += solanaTextW + 14;

  // "· Not financial advice"
  ctx.fillStyle = textMuted;
  ctx.font = '500 17px "Inter", system-ui, sans-serif';
  ctx.fillText(disclaimerText, curX, footerY);

  // Trigger download
  const link = document.createElement('a');
  const parsedDate = updatedAt ? new Date(updatedAt) : new Date();
  const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const slugDate = validDate.toISOString().slice(0, 10);
  link.download = `narrative-rotation-radar-${timeframe}-${theme}-${slugDate}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
