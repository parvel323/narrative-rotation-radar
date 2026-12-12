import type { AppThemeId } from '../hooks/useTheme';

export interface SectorTheme {
  hex: string;
  cssVar: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const SECTOR_DARK_COLORS: Record<string, string> = {
  'solana-meme-coins': '#7AA2C4', // Slate Blue
  'pump-fun': '#E07A94', // Dusty Rose
  'ai-agents': '#47C4BE', // Teal
  'ai-meme-coins': '#AA96DA', // Muted Violet
  depin: '#72C78E', // Sage
  'real-world-assets-rwa': '#E0BF7B', // Sand
  'decentralized-finance-defi': '#78BFE8', // Ice Blue
  'liquid-staking-tokens': '#B4C46C', // Olive
  gaming: '#F08D64', // Copper
  'decentralized-perpetuals': '#A5B2C2', // Steel Grey
};

export const SECTOR_LIGHT_COLORS: Record<string, string> = {
  'solana-meme-coins': '#2563EB', // Deep Royal Blue
  'pump-fun': '#BE185D', // Deep Rose
  'ai-agents': '#0F766E', // Deep Teal
  'ai-meme-coins': '#6D28D9', // Deep Violet
  depin: '#15803D', // Deep Sage Green
  'real-world-assets-rwa': '#B45309', // Deep Amber Sand
  'decentralized-finance-defi': '#0369A1', // Deep Blue
  'liquid-staking-tokens': '#4D7C0F', // Deep Olive
  gaming: '#C2410C', // Deep Copper
  'decentralized-perpetuals': '#475569', // Deep Steel Slate
};

function getCurrentThemeContext(explicitTheme?: AppThemeId): AppThemeId {
  if (explicitTheme) return explicitTheme;
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'light') return 'light';
    if (attr === 'dark') return 'dark';
    return 'midnight';
  }
  return 'midnight';
}

export function getSectorHexColor(sectorId: string, theme?: AppThemeId): string {
  const activeTheme = getCurrentThemeContext(theme);
  const colorMap = activeTheme === 'light' ? SECTOR_LIGHT_COLORS : SECTOR_DARK_COLORS;
  return colorMap[sectorId] || (activeTheme === 'light' ? '#334155' : '#D4D4D8');
}

export function getSectorTheme(sectorId: string, theme?: AppThemeId): SectorTheme {
  const hex = getSectorHexColor(sectorId, theme);
  const cssVar = `var(--sec-${sectorId}, ${hex})`;
  return {
    hex,
    cssVar,
    bgClass: `bg-[var(--sec-${sectorId},${hex})]`,
    textClass: `text-[var(--sec-${sectorId},${hex})]`,
    borderClass: `border-[var(--sec-${sectorId},${hex})]`,
  };
}
