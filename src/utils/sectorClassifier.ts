import type { RadarResponse, SectorData, SectorToken } from '../types/radar';

export interface RawMarketCoin {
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

export interface SectorDefinition {
  id: string;
  label: string;
  shortLabel: string;
  solanaNative: boolean;
  description: string;
}

export const TARGET_SECTORS: SectorDefinition[] = [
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

// Exclude fiat stablecoins, wrapped BTC/ETH, and base SOL from sub-sector aggregates
const EXCLUDED_FROM_SECTORS_IDS = new Set([
  'solana',
  'wrapped-solana',
  'tether',
  'usd-coin',
  'usds',
  'dai',
  'first-digital-usd',
  'paypal-usd',
  'global-dollar',
  'ethena-usde',
  'ethena-staked-usde',
  'usd1-wlfi',
  'open-usd',
  'usdgo',
  'sofiusd',
  'syrupusdc',
  'euro-coin',
  'payfi-strategy-token-usdc',
  'susdai',
  'usdtb',
  'apxusd',
  'onyc',
  'hastra-wrapped-ylds',
  're-protocol-reusd',
  'usx',
  'societe-generale-forge-eurcv',
  'agora-dollar',
  'allunity-chf',
  'cash-4',
  'apyusd',
  'wrapped-savings-rusd',
  'usd-infra',
  'frax-usd',
  'usdu',
  'jupusd',
  'jl-jupusd',
  'straitsx-xusd',
  'tokenised-gbp',
  'paxos-standard',
  'usdpt-western-union',
  'xsgd',
  'schuman-europ',
  'brz',
  'cad-digital',
  'wrappedm-by-m0',
  'blackrock-daily-reinvestment-stablecoin-reserve-vehicle',
  'wrapped-bitcoin',
  'coinbase-wrapped-btc',
  'ignition-fbtc',
  'solv-btc',
  'lombard-staked-btc',
  'gate-wrapped-btc',
  'tbtc',
  'universal-btc',
  'solv-protocol-solvbtc-bbn',
  'okx-wrapped-btc',
  'wrapped-ether',
  'wrapped-ethereum-sollet',
  'weth',
  'staked-ether',
  'chainlink',
  'hex-trust-wrapped-xrp',
  'solana-bridged-trx-solana',
  'omnibridge-bridged-zcash-solana',
]);

const EXCLUDED_STABLE_SYMBOLS = new Set([
  'usdt',
  'usdc',
  'usds',
  'dai',
  'fdusd',
  'pyusd',
  'usdg',
  'usde',
  'susde',
  'usd1',
  'ousd',
  'usdgo',
  'eurc',
  'eurcv',
  'ausd',
  'usdx',
  'usdp',
  'xusd',
  'usdu',
  'jupusd',
  'jljupusd',
  'frxusd',
  'xsgd',
  'europ',
  'brz',
  'wbtc',
  'cbbtc',
  'fbtc',
  'solvbtc',
  'lbtc',
  'tbtc',
  'weth',
  'soeth',
  'wsol',
  'sol',
]);

interface SectorMatcher {
  ids: Set<string>;
  symbols: Set<string>;
  keywords?: string[];
}

const SECTOR_MATCHERS: Record<string, SectorMatcher> = {
  'solana-meme-coins': {
    ids: new Set([
      'official-trump',
      'spx6900',
      'pudgy-penguins',
      'bonk',
      'dogwifcoin',
      'popcat',
      'cat-in-a-dogs-world',
      'book-of-meme',
      'melania-meme',
      'baby-doge-coin',
      'non-playable-coin',
      'dog-go-to-the-moon-rune',
      'comedian',
      'troll-2',
      'rekt-4',
      'useless-3',
      'gohome',
      'neet',
      'loaded-lions',
      'super-inu-2',
      'anonymous-cat',
      'fight-2',
      'capybobo',
      'gigachad-2',
      'ponke',
      'slerf',
      'myro',
      'wen-4',
      'mumu-the-bull-3',
      'michicoin',
      'retardio',
      'billy',
      'nubcat',
      'maneki',
      'hege',
      'samoyedcoin',
      'fwog',
      'aura-2',
      'mother-iggy',
      'daddy-tate',
    ]),
    symbols: new Set([
      'trump',
      'spx',
      'pengu',
      'bonk',
      'wif',
      'popcat',
      'mew',
      'bome',
      'melania',
      'babydoge',
      'npc',
      'dog',
      'ban',
      'troll',
      'rekt',
      'useless',
      'gohome',
      'neet',
      'lion',
      'si',
      'zcat',
      'fight',
      'pybobo',
      'giga',
      'ponke',
      'slerf',
      'myro',
      'wen',
      'mumu',
      'michi',
      'billy',
      'retardio',
      'samo',
      'fwog',
      'mother',
      'daddy',
      'maneki',
      'hege',
      'nub',
    ]),
  },
  'pump-fun': {
    ids: new Set([
      'pump-fun',
      'fartcoin',
      'peanut-the-squirrel',
      'moo-deng',
      'jelly-my-jelly',
      'alchemist-ai',
      'zerebro',
      'ai-rig-complex',
      'just-a-chill-guy',
      'goatseus-maximus',
      'act-i-the-ai-prophecy',
      'griffain',
      'pippin',
      'swarms',
      'vine',
      'yzy',
      'nyc-token',
      'pumpcade',
      'rif-token',
      'ava-ai',
      'luce',
      'vvaifu',
      'fwog',
    ]),
    symbols: new Set([
      'pump',
      'fartcoin',
      'pnut',
      'moodeng',
      'jellyjelly',
      'alch',
      'zerebro',
      'arc',
      'chillguy',
      'goat',
      'act',
      'griffain',
      'pippin',
      'swarms',
      'vine',
      'yzy',
      'nyc',
      'pumpcade',
      'rif',
      'ava',
      'vvaifu',
    ]),
  },
  'ai-agents': {
    ids: new Set([
      'virtual-protocol',
      'holoworld',
      'nosana',
      'ai-rig-complex',
      'alchemist-ai',
      'zerebro',
      'flock-2',
      'kled-ai',
      'cortex-2',
      'openai-republic-pre-ipo',
      'bio-protocol',
      'ai16z',
      'elizaos',
      'griffain',
      'swarms',
      'pippin',
      'ava-ai',
      'vvaifu',
      'tars-protocol',
      'neur',
      'top-hat',
    ]),
    symbols: new Set([
      'virtual',
      'holo',
      'nos',
      'arc',
      'alch',
      'zerebro',
      'flock',
      'kled',
      'cx',
      'preopai',
      'bio',
      'ai16z',
      'eliza',
      'griffain',
      'swarms',
      'pippin',
      'tai',
      'neur',
      'hat',
    ]),
    keywords: ['agent', 'eliza', 'ai16z', 'swarm', 'holoworld', 'kled'],
  },
  'ai-meme-coins': {
    ids: new Set([
      'fartcoin',
      'zerebro',
      'ai-rig-complex',
      'alchemist-ai',
      'kled-ai',
      'goatseus-maximus',
      'act-i-the-ai-prophecy',
      'pippin',
      'ai16z',
      'griffain',
      'swarms',
      'vvaifu',
      'memes-ai',
      'shoggoth',
      'dolos-the-bully',
      'koala-ai',
      'large-language-model',
    ]),
    symbols: new Set([
      'fartcoin',
      'zerebro',
      'arc',
      'alch',
      'kled',
      'goat',
      'act',
      'pippin',
      'ai16z',
      'griffain',
      'swarms',
      'vvaifu',
      'memesai',
      'llm',
      'shoggoth',
      'bully',
    ]),
  },
  depin: {
    ids: new Set([
      'render-token',
      'grass',
      'geodnet',
      'helium',
      'helium-mobile',
      'helium-iot',
      'aethir',
      'peaq-2',
      'io',
      'io-net',
      'nosana',
      'silencio',
      'world-mobile-token',
      'starpower',
      'doublezero',
      'bless-2',
      'arcium',
      'ore',
      'hivemapper',
      'shadow-token',
      'genesysgo-shadow',
      'akash-network',
      'arweave',
      'roam',
      'natix-network',
      'aleph',
      'basic-attention-token',
      'seeker',
    ]),
    symbols: new Set([
      'render',
      'rndr',
      'grass',
      'geod',
      'hnt',
      'mobile',
      'iot',
      'ath',
      'peaq',
      'io',
      'nos',
      'slc',
      'wmtx',
      'star',
      '2z',
      'bless',
      'arx',
      'ore',
      'honey',
      'shdw',
      'akt',
      'ar',
      'roam',
      'natix',
      'bat',
      'skr',
    ]),
  },
  'real-world-assets-rwa': {
    ids: new Set([
      'ondo-finance',
      'ondo-us-dollar-yield',
      'blackrock-usd-institutional-digital-liquidity-fund',
      'hashnote-usyc',
      'superstate-short-duration-us-government-securities-fund-ustb',
      'janus-henderson-anemoy-aaa-clo-fund',
      'ousg',
      'nvidia-xstock',
      'circle-xstock',
      'sp500-xstock',
      'microstrategy-xstock',
      'nasdaq-xstock',
      'tesla-xstock',
      'alphabet-xstock',
      'spacex-xstocks',
      'anthropic-xstock',
      'intel-xstock',
      'sandisk-corporation-xstock',
      'strategy-pp-variable-xstock',
      'vaneck-treasury-fund',
      'apollo-diversified-credit-securitize-fund',
      'securitize-corp',
      'defi-janus-henderson-anemoy-aaa-clo-fund',
      'nvidia-ondo-tokenized-stock',
      'tesla-ondo-tokenized-stock',
      'alphabet-class-a-ondo-tokenized-stock',
      'microstrategy-ondo-tokenized-stock',
      'circle-internet-group-ondo-tokenized-stock',
      'hims-hers-health-ondo-tokenized-stock',
      'micron-technology-ondo-tokenized-stock',
      'spacex-ondo-tokenized-stock',
      'anthropic-ondo-tokenized-stock',
      'ishares-core-s-p-500-etf-ondo-tokenized-etf',
      'spdr-s-p-500-etf-ondo-tokenized-etf',
      'invesco-qqq-etf-ondo-tokenized-etf',
      'ishares-0-3-month-treasury-bond-etf-ondo-tokenized-etf',
      'ishares-20-year-treasury-bond-etf-ondo-tokenized-etf',
      'ishares-silver-trust-ondo-tokenized-stock',
      'ishares-core-msci-eafe-etf-ondo-tokenized-etf',
      'ishares-core-us-aggregate-bond-etf-ondo-tokenized-etf',
      'ondo-high-growth-powered-by-blackrock',
      'ondo-ai-leaders-portfolio',
      'ondo-magnificent-7-and-crypto-portfolio',
      'strategy-stretch-preferred-ondo-tokenized',
      'neuberger-securitize-high-income-tokenized-fund',
      'obligate-trade-finance-yield',
      'credible-finance',
      'parcl',
      'pax-gold',
      'tether-gold-tokens',
      'matrixdock-gold',
      'nest-blackopal-liquidstone-ii-vault',
      'collector-crypt',
    ]),
    symbols: new Set([
      'ondo',
      'usdy',
      'buidl',
      'usyc',
      'ustb',
      'ousg',
      'jaaa',
      'dejaaa',
      'nvdax',
      'crclx',
      'spyx',
      'mstrx',
      'qqqx',
      'tslax',
      'googlx',
      'spcxx',
      'antx',
      'intcx',
      'sndkx',
      'strcx',
      'vbill',
      'acred',
      'secz',
      'nvdaon',
      'tslaon',
      'googlon',
      'mstron',
      'crclon',
      'himson',
      'muon',
      'spcxon',
      'anton',
      'ivvon',
      'spyon',
      'qqqon',
      'sgovon',
      'tlton',
      'slvon',
      'iefaon',
      'aggon',
      'blkgrwon',
      'brainon',
      'mag7xon',
      'strcon',
      'hinc',
      'otfy',
      'cred',
      'prcl',
      'paxg',
      'xaut0',
      'xaum',
      'nopal',
      'cards',
      'spcx',
    ]),
    keywords: ['xstock', 'tokenized', 'treasury', 'securitize', 'ondo'],
  },
  'decentralized-finance-defi': {
    ids: new Set([
      'jupiter-exchange-solana',
      'raydium',
      'kamino',
      'orca',
      'meteora',
      'pyth-network',
      'debridge',
      'wormhole',
      'sanctum-2',
      'jito-governance-token',
      'zebec-network',
      'backpack',
      'metaplex',
      'woo-network',
      'unitas',
      'swop-2',
      'home',
      'marinade',
      'solend',
      'bonfida',
      'saros-finance',
      'hastra-prime',
      'hastra-auto',
      'magic-eden',
    ]),
    symbols: new Set([
      'jup',
      'ray',
      'kmno',
      'orca',
      'met',
      'pyth',
      'dbr',
      'w',
      'sanc',
      'cloud',
      'jto',
      'zbcn',
      'bp',
      'mplx',
      'woo',
      'up',
      'swop',
      'home',
      'mnde',
      'slnd',
      'fida',
      'saros',
      'prime',
      'me',
    ]),
  },
  'liquid-staking-tokens': {
    ids: new Set([
      'jito-staked-sol',
      'binance-staked-sol',
      'drift-staked-sol',
      'jupiter-staked-sol',
      'dfdv-staked-sol',
      'msol',
      'marinade-staked-sol',
      'socean-staked-sol',
      'phantom-staked-sol',
      'the-vault-staked-sol',
      'jpool',
      'bybit-staked-sol',
      'blazestake-staked-sol',
      'gate-staked-sol',
      'mexc-staked-sol',
      'helius-staked-sol',
      'jito-governance-token',
      'sanctum-2',
      'marinade',
    ]),
    symbols: new Set([
      'jitosol',
      'bnsol',
      'dsol',
      'jupsol',
      'dfdvsol',
      'msol',
      'inf',
      'psol',
      'vsol',
      'jsol',
      'bbsol',
      'bsol',
      'gtsol',
      'mxsol',
      'hsol',
      'jto',
      'sanc',
      'cloud',
      'mnde',
      'stsol',
      'lainesol',
    ]),
    keywords: ['staked sol', 'staked-sol'],
  },
  gaming: {
    ids: new Set([
      'gala',
      'stepn',
      'infinity-gaming',
      'carv',
      'portal-2',
      'deapcoin',
      'moonbirds',
      'pumpcade',
      'magic-eden',
      'star-atlas',
      'star-atlas-dao',
      'aurory',
      'genopets',
      'nyan-heroes',
      'sonic-svm',
      'green-satoshi-token',
      'prize-protocol',
      'croatian-ff-fan-token',
    ]),
    symbols: new Set([
      'gala',
      'gmt',
      '$inf8',
      'inf8',
      'carv',
      'portal',
      'dep',
      'birb',
      'pumpcade',
      'me',
      'atlas',
      'polis',
      'aury',
      'gene',
      'nyan',
      'sonic',
      'gst',
      'prize',
    ]),
    keywords: ['gaming', 'game', 'metaverse', 'arcade'],
  },
  'decentralized-perpetuals': {
    ids: new Set([
      'jupiter-perpetuals-liquidity-provider-token',
      'wormhole-bridged-hype',
      'mango-markets',
      'drift-protocol',
      'injective-protocol',
      'jupiter-exchange-solana',
      'backpack',
      'zeta-markets',
      'adrena',
      'flash-trade',
      'zetachain',
    ]),
    symbols: new Set([
      'jlp',
      'hype',
      'mngo',
      'drift',
      'inj',
      'jup',
      'bp',
      'zex',
      'adx',
      'faf',
      'order',
    ]),
    keywords: ['perpetual', 'perps'],
  },
};

function nullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function toSectorToken(coin: RawMarketCoin): SectorToken {
  return {
    id: coin.id,
    symbol: (coin.symbol || '').toUpperCase(),
    name: coin.name || coin.id,
    image: coin.image || '',
    currentPrice: Number(coin.current_price || 0),
    marketCap: Number(coin.market_cap || 0),
    volume24h: Number(coin.total_volume || 0),
    change1h: nullableNum(coin.price_change_percentage_1h_in_currency),
    change24h: nullableNum(
      coin.price_change_percentage_24h_in_currency ?? coin.price_change_percentage_24h
    ),
    change7d: nullableNum(coin.price_change_percentage_7d_in_currency),
    change14d: nullableNum(coin.price_change_percentage_14d_in_currency),
    change30d: nullableNum(coin.price_change_percentage_30d_in_currency),
    change1y: nullableNum(coin.price_change_percentage_1y_in_currency),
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

function matchesSector(coin: RawMarketCoin, sectorId: string): boolean {
  const matcher = SECTOR_MATCHERS[sectorId];
  if (!matcher) return false;

  const id = (coin.id || '').toLowerCase();
  const sym = (coin.symbol || '').toLowerCase();
  const name = (coin.name || '').toLowerCase();

  if (matcher.ids.has(id) || matcher.symbols.has(sym)) {
    return true;
  }
  if (matcher.keywords && matcher.keywords.some((kw) => name.includes(kw) || id.includes(kw))) {
    return true;
  }
  return false;
}

export function buildRadarFromMarkets(
  rawCoins: RawMarketCoin[],
  updatedAt = new Date().toISOString()
): RadarResponse {
  const validCoins = rawCoins.filter((c) => c && c.id && Number(c.current_price || 0) > 0);

  // Featured tokens for the top ticker (always include SOL + top non-stablecoins)
  const featuredTokens: SectorToken[] = [];
  for (const coin of validCoins) {
    const id = coin.id.toLowerCase();
    const sym = (coin.symbol || '').toLowerCase();
    const isStableOrWrapped =
      id !== 'solana' &&
      (EXCLUDED_FROM_SECTORS_IDS.has(id) || EXCLUDED_STABLE_SYMBOLS.has(sym));
    if (isStableOrWrapped) continue;
    featuredTokens.push(toSectorToken(coin));
    if (featuredTokens.length >= 30) break;
  }

  const eligibleCoins = validCoins.filter((coin) => {
    const id = coin.id.toLowerCase();
    const sym = (coin.symbol || '').toLowerCase();
    return !EXCLUDED_FROM_SECTORS_IDS.has(id) && !EXCLUDED_STABLE_SYMBOLS.has(sym);
  });

  const sectors: SectorData[] = [];

  for (const def of TARGET_SECTORS) {
    const matchedCoins = eligibleCoins.filter((c) => matchesSector(c, def.id));
    const tokens = matchedCoins
      .map(toSectorToken)
      .sort((a, b) => b.marketCap - a.marketCap);

    if (tokens.length === 0) continue;

    const marketCap = tokens.reduce((sum, t) => sum + t.marketCap, 0);
    const volume24h = tokens.reduce((sum, t) => sum + t.volume24h, 0);
    const change1h = computeWeightedChange(tokens, 'change1h');
    const change24h = computeWeightedChange(tokens, 'change24h');
    const change7d = computeWeightedChange(tokens, 'change7d');
    const change14d = computeWeightedChange(tokens, 'change14d');
    const change30d = computeWeightedChange(tokens, 'change30d');
    const change1y = computeWeightedChange(tokens, 'change1y');
    const topTokens = tokens.slice(0, 100);

    sectors.push({
      id: def.id,
      label: def.label,
      shortLabel: def.shortLabel,
      cgCategoryName: def.label,
      solanaNative: def.solanaNative,
      categoryFallback: false,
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
      globalMarketCap: marketCap,
      globalVolume24h: volume24h,
      globalChange24h: change24h,
    });
  }

  return {
    sectors,
    featuredTokens,
    discoveredCategoryCount: sectors.length,
    solanaUniverseSize: validCoins.length,
    updatedAt,
    cached: false,
    source: 'coingecko-live',
  };
}
