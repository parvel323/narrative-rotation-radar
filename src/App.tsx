import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  Compass,
  Layers,
  Activity,
  Database,
  TrendingUp,
} from 'lucide-react';
import type {
  BubbleMetric,
  QuadrantPairId,
  RadarResponse,
  SectorData,
  TimeframeWindow,
  TrendingPool,
} from './types/radar';
import { fetchRadarData, fetchTrendingPools } from './services/radarApi';
import { SectorRadarMap } from './components/SectorRadarMap';
import { TodaysRotationCard } from './components/TodaysRotationCard';
import { SectorTokenInspector } from './components/SectorTokenInspector';
import { SolanaDexPulse } from './components/SolanaDexPulse';
import { MarketShareBar } from './components/MarketShareBar';
import { CREATOR_AVATAR_URL, CREATOR_PROFILE_URL } from './components/CreatorWatermark';
import { CoinGeckoLogo } from './components/CoinGeckoLogo';
import { RadarBrandLogo } from './components/BrandLogos';
import { AnimatedNumber } from './components/AnimatedNumber';
import { SectionLabel } from './components/SectionHeader';
import { TypewriterHeadline, type StoryChunk } from './components/TypewriterHeadline';
import { HowItWorksModal } from './components/HowItWorksModal';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { useTheme } from './hooks/useTheme';
import { getSectorTheme } from './utils/sectorColors';
import { LivePriceTicker } from './components/LivePriceTicker';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  formatSignedPct,
  formatUsdCompact,
  formatUtcTime,
  getSectorEffectiveChange,
  getTimeframeMeta,
  TIMEFRAMES,
} from './utils/formatters';

const ENTERED_SESSION_KEY = 'nrr_entered_radar';

export default function App() {
  const { theme, setTheme } = useTheme();
  const [hasEntered, setHasEntered] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ENTERED_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [radar, setRadar] = useState<RadarResponse | null>(null);
  const [pools, setPools] = useState<TrendingPool[]>([]);
  const [poolsUpdatedAt, setPoolsUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [poolsLoading, setPoolsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [timeframe, setTimeframe] = useState<TimeframeWindow>('24h');
  const [bubbleMetric, setBubbleMetric] = useState<BubbleMetric>('marketCap');
  const [anomalyFilter, setAnomalyFilter] = useState<boolean>(true);
  const [quadrantPair, setQuadrantPair] = useState<QuadrantPairId>('24h_7d');
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');

  const handleEnterRadar = useCallback(() => {
    try {
      sessionStorage.setItem(ENTERED_SESSION_KEY, 'true');
    } catch {
      // Ignore sessionStorage restrictions
    }
    setHasEntered(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleReturnToWelcome = useCallback(() => {
    try {
      sessionStorage.removeItem(ENTERED_SESSION_KEY);
    } catch {
      // Ignore sessionStorage restrictions
    }
    setHasEntered(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const applyRadarData = useCallback((data: RadarResponse, tfKey: TimeframeWindow = '24h') => {
    setRadar(data);
    setError(null);
    setSelectedSectorId((prev) => {
      if (prev && data.sectors.some((s) => s.id === prev)) return prev;
      const best = [...data.sectors].sort((a, b) => {
        const ca = getSectorEffectiveChange(a, tfKey, true) ?? -Infinity;
        const cb = getSectorEffectiveChange(b, tfKey, true) ?? -Infinity;
        return cb - ca;
      })[0];
      return best?.id || data.sectors[0]?.id || null;
    });
  }, []);

  const loadAll = useCallback(
    async (forceRefresh = false, tfKey: TimeframeWindow = '24h') => {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await fetchRadarData(forceRefresh, (fresh) => {
          applyRadarData(fresh, tfKey);
        });
        applyRadarData(data, tfKey);
      } catch (err) {
        setRadar((prev) => {
          if (prev && prev.sectors.length > 0) {
            return prev;
          }
          const rawMsg = (err as Error)?.message || '';
          const friendly =
            !rawMsg || rawMsg.toLowerCase().includes('failed to fetch')
              ? 'Unable to reach CoinGecko right now. Please try again in a moment.'
              : rawMsg;
          setError(friendly);
          return prev;
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [applyRadarData]
  );

  const loadPools = useCallback(async (forceRefresh = false) => {
    setPoolsLoading(true);
    try {
      const res = await fetchTrendingPools(forceRefresh, (fresh) => {
        setPools(fresh.pools);
        setPoolsUpdatedAt(fresh.updatedAt);
      });
      setPools(res.pools);
      setPoolsUpdatedAt(res.updatedAt);
    } catch {
      // Optional DEX pulse fails silently without blocking CoinGecko radar
    } finally {
      setPoolsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Fire ONLY 2 parallel calls immediately on mount (even while on Welcome screen)
    loadAll(false, '24h');
    loadPools(false);
  }, [loadAll, loadPools]);

  // Scroll spy for active navigation tab
  useEffect(() => {
    if (!hasEntered) return;
    const handleScroll = () => {
      const sections = ['overview', 'radar', 'rotation', 'tokens', 'dex'];
      const scrollPos = window.scrollY + 120;
      for (const secId of sections) {
        const el = document.getElementById(secId);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveTab(secId);
            break;
          }
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasEntered]);

  const scrollToSection = (id: string) => {
    setActiveTab(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const sectors = radar?.sectors || [];
  const tfMeta = getTimeframeMeta(timeframe);

  const selectedSector = useMemo<SectorData | null>(
    () => sectors.find((s) => s.id === selectedSectorId) || sectors[0] || null,
    [sectors, selectedSectorId]
  );

  const handleSelectSector = (sector: SectorData) => {
    setSelectedSectorId(sector.id);
  };

  const kpis = useMemo(() => {
    if (sectors.length === 0) {
      return {
        totalMc: 0,
        totalVol: 0,
        leader: null as SectorData | null,
        leaderPct: null as number | null,
      };
    }
    const totalMc = sectors.reduce((sum, s) => sum + s.marketCap, 0);
    const totalVol = sectors.reduce((sum, s) => sum + s.volume24h, 0);

    const ranked = sectors
      .map((s) => ({ s, pct: getSectorEffectiveChange(s, timeframe, anomalyFilter) }))
      .filter((x): x is { s: SectorData; pct: number } => x.pct !== null)
      .sort((a, b) => b.pct - a.pct);

    const top = ranked[0];
    return {
      totalMc,
      totalVol,
      leader: top ? top.s : sectors[0],
      leaderPct: top ? top.pct : null,
    };
  }, [sectors, timeframe, anomalyFilter]);

  const [avatarFailed, setAvatarFailed] = useState(false);

  const storyChunks = useMemo<StoryChunk[]>(() => {
    if (sectors.length === 0) return [];
    const ranked = sectors
      .map((s) => ({ s, pct: getSectorEffectiveChange(s, timeframe, anomalyFilter) }))
      .filter((x): x is { s: SectorData; pct: number } => x.pct !== null);

    if (ranked.length === 0) return [];

    const biggestInflow = [...ranked]
      .filter((x) => x.pct > 0)
      .sort((a, b) => b.pct - a.pct)[0];
    const biggestOutflow = [...ranked]
      .filter((x) => x.pct < 0)
      .sort((a, b) => a.pct - b.pct)[0];

    if (!biggestInflow) {
      return [
        { text: 'Most Solana sectors are cooling off ', type: 'plain' },
        { text: `${tfMeta.storyNoun}.`, type: 'plain' },
      ];
    }

    if (biggestOutflow && biggestOutflow.s.id !== biggestInflow.s.id) {
      return [
        { text: 'Capital is rotating out of ', type: 'plain' },
        { text: biggestOutflow.s.label, type: 'outflow' },
        { text: ' into ', type: 'plain' },
        { text: biggestInflow.s.label, type: 'inflow' },
        { text: ` ${tfMeta.storyNoun}.`, type: 'plain' },
      ];
    }

    return [
      { text: 'Capital is rotating into ', type: 'plain' },
      { text: biggestInflow.s.label, type: 'inflow' },
      { text: ` ${tfMeta.storyNoun}.`, type: 'plain' },
    ];
  }, [sectors, timeframe, anomalyFilter, tfMeta.storyNoun]);

  const updatedLabel = radar?.updatedAt ? formatUtcTime(radar.updatedAt) : 'Syncing';

  if (!hasEntered) {
    return (
      <WelcomeScreen
        onEnter={handleEnterRadar}
        isDataReady={Boolean(radar && radar.sectors.length > 0)}
      />
    );
  }

  return (
    <div className="theme-aware min-h-screen w-full bg-[var(--bg-app-gradient)] text-[var(--text-secondary)] flex flex-col selection:bg-[var(--accent-amber)] selection:text-black pb-16 md:pb-0">
      {/* ONE Sticky Wrapper for Header & Ticker */}
      <div className="sticky top-0 z-[100] w-full bg-[var(--bg-header)] backdrop-blur-md border-b border-[rgba(255,255,255,0.08)]">
        <header className="h-14 w-full px-3 sm:px-4 flex items-center justify-between gap-3">
          {/* Left: App name + Navigation Tabs */}
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={handleReturnToWelcome}
              title="Return to Welcome screen"
              className="group flex items-center gap-2.5 shrink-0 min-w-0 rounded-[8px] pr-1.5 py-0.5 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] cursor-pointer"
            >
              <RadarBrandLogo size={32} className="shadow-[0_0_12px_rgba(6,182,212,0.22)] rounded-[8px] transition-transform duration-200 group-hover:scale-105" />
              <span className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                Narrative Rotation Radar
              </span>
            </button>

            {/* Desktop Navigation Tabs with distinct signature colors & icon badges */}
            <nav className="hidden lg:flex items-center gap-1.5 p-1 rounded-[10px] border border-[rgba(255,255,255,0.08)] bg-[rgba(10,14,23,0.7)] backdrop-blur-md">
              {[
                { id: 'overview', label: 'Overview', icon: Layers, color: '#06B6D4' },
                { id: 'radar', label: 'Radar', icon: Compass, color: '#8B5CF6' },
                { id: 'rotation', label: 'Rotation', icon: Activity, color: '#F59E0B' },
                { id: 'tokens', label: 'Tokens', icon: Database, color: '#10B981' },
                { id: 'dex', label: 'DEX', icon: TrendingUp, color: '#EC4899' },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => scrollToSection(tab.id)}
                    style={{
                      borderColor: isActive ? tab.color : `${tab.color}35`,
                      backgroundColor: isActive ? `${tab.color}24` : `${tab.color}0D`,
                      boxShadow: isActive ? `0 0 14px ${tab.color}40` : undefined,
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium transition-all duration-200 border cursor-pointer ${
                      isActive
                        ? 'text-white font-semibold scale-[1.02]'
                        : 'text-[#D4D4D8] hover:text-white hover:border-opacity-60'
                    }`}
                  >
                    <span
                      className="flex items-center justify-center h-4 w-4 rounded-[4px] shrink-0"
                      style={{
                        backgroundColor: `${tab.color}25`,
                      }}
                    >
                      <Icon className="h-3 w-3" style={{ color: tab.color }} />
                    </span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Timeframe, Live Badge, Refresh, Theme, Avatar */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Timeframe Selector Pill Group */}
            <div className="hidden sm:inline-flex items-center gap-1 bg-[rgba(10,14,23,0.7)] p-1 rounded-[10px] border border-[rgba(255,255,255,0.08)]">
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf.id;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setTimeframe(tf.id)}
                    className={`px-2.5 py-1 font-mono text-[11px] rounded-[6px] transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#F5B841] text-black font-bold border-[#F5B841] shadow-[0_0_12px_rgba(245,184,65,0.4)]'
                        : 'border-transparent text-[#8A8F98] hover:text-white hover:bg-white/5 hover:border-white/10'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>

            {/* Official CoinGecko Live Badge */}
            <div className="hidden md:flex items-center gap-2 font-mono text-[11px] tabular-nums bg-[#8DC63F]/10 border border-[#8DC63F]/35 px-2.5 py-1 rounded-[8px] shadow-[0_0_10px_rgba(141,198,63,0.15)]">
              <span
                className="h-2 w-2 rounded-full bg-[#8DC63F] animate-pulse shrink-0 shadow-[0_0_6px_#8DC63F]"
                aria-hidden="true"
              />
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-[#8DC63F] font-bold">LIVE ·</span>
                <CoinGeckoLogo size={14} />
                <span className="text-white font-semibold">CoinGecko</span>
              </span>
            </div>

            {/* Theme Switcher */}
            <ThemeSwitcher currentTheme={theme} onThemeChange={setTheme} />

            {/* Refresh Button with Cyan accent hover */}
            <button
              type="button"
              aria-label="Refresh live data"
              title="Refresh live data"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                loadAll(true, timeframe);
                loadPools(true);
              }}
              disabled={refreshing || loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#06B6D4]/30 bg-[#06B6D4]/10 text-[#06B6D4] transition-all hover:border-[#06B6D4]/70 hover:bg-[#06B6D4]/20 hover:text-white hover:shadow-[0_0_10px_rgba(6,182,212,0.3)] disabled:opacity-40 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            {/* Pavel's Round Avatar */}
            <a
              href={CREATOR_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Created by Pavel"
              className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--accent-amber)]/70 bg-[var(--bg-panel)] transition-transform hover:scale-105"
            >
              {!avatarFailed ? (
                <img
                  src={CREATOR_AVATAR_URL}
                  alt="Pavel"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">P</span>
              )}
            </a>
          </div>
        </header>

        <LivePriceTicker
          sectors={sectors}
          featuredTokens={radar?.featuredTokens}
          timeframe={timeframe}
        />
      </div>

      {/* Main Fluid Area (Edge-to-Edge, 12px gaps) */}
      <main className="w-full flex-1 flex flex-col gap-3 p-3 sm:p-4">
        {/* Mobile Timeframe Bar */}
        <div className="sm:hidden flex items-center justify-between bg-[var(--bg-panel)] p-2.5 rounded-[12px] border border-[var(--border-color)] shadow-xs">
          <span className="font-mono text-xs text-[#8A8F98] font-medium">Timeframe:</span>
          <div className="flex items-center gap-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`px-2.5 py-1 font-mono text-[11px] rounded-[6px] transition-all border ${
                  timeframe === tf.id
                    ? 'bg-[#F5B841] text-black font-bold border-[#F5B841] shadow-[0_0_10px_rgba(245,184,65,0.35)]'
                    : 'bg-white/5 border-white/5 text-[#8A8F98] hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>

        {/* Unified Subtle Error Banner */}
        {error && !loading && sectors.length === 0 && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-[10px] border border-[var(--color-outflow)]/35 bg-[var(--bg-panel)] px-4 py-3 text-xs text-[var(--text-primary)] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[var(--color-outflow)] shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                loadAll(true, timeframe);
                loadPools(true);
              }}
              className="self-start rounded-[6px] border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1.5 font-medium text-[var(--accent-amber)] hover:bg-[var(--bg-hover)] sm:self-auto cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* SECTION 1: OVERVIEW (Stats & Market Share) */}
        <section id="overview" className="space-y-3">
          <div className="terminal-panel flex flex-col gap-3 p-4 sm:p-5 rounded-[10px] border border-[var(--border-color)] bg-[var(--bg-panel)]">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="solana-shimmer-title text-xl font-semibold tracking-tight sm:text-2xl">
                  Solana Sector Rotation
                </h1>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Professional narrative rotation & capital flow terminal · {updatedLabel}
                </p>
              </div>
              {radar ? (
                <div className="flex flex-col sm:items-end gap-1">
                  <div className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {(radar.solanaUniverseSize ?? 0).toLocaleString()} Solana tokens indexed
                  </div>
                  {storyChunks.length > 0 && (
                    <TypewriterHeadline chunks={storyChunks} timeframeKey={timeframe} />
                  )}
                </div>
              ) : loading ? (
                <div className="flex flex-col sm:items-end gap-1.5">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-4 w-56 animate-pulse rounded bg-white/[0.06]" />
                </div>
              ) : null}
            </div>

            {/* 4-Column Stats Row */}
            <div className="grid grid-cols-2 divide-y divide-[var(--border-color)] sm:grid-cols-4 sm:divide-x sm:divide-y-0 bg-[var(--bg-subtle)] rounded-[8px] border border-[var(--border-color)]">
              <div className="min-w-0 px-4 py-3">
                <SectionLabel>Solana Sectors</SectionLabel>
                <div className="mt-1 font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums sm:text-xl">
                  {sectors.length > 0 ? (
                    <AnimatedNumber value={sectors.length} formatter={(v) => Math.round(v).toString()} />
                  ) : loading ? (
                    <div className="mt-1 h-6 w-12 animate-pulse rounded-[5px] bg-white/[0.08]" />
                  ) : (
                    '—'
                  )}
                </div>
              </div>

              <div className="min-w-0 px-4 py-3">
                <SectionLabel>Combined Market Cap</SectionLabel>
                <div className="mt-1 font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums sm:text-xl">
                  {kpis.totalMc > 0 ? (
                    <AnimatedNumber value={kpis.totalMc} formatter={(v) => formatUsdCompact(v)} />
                  ) : loading ? (
                    <div className="mt-1 h-6 w-24 animate-pulse rounded-[5px] bg-white/[0.08]" />
                  ) : (
                    '—'
                  )}
                </div>
              </div>

              <div className="min-w-0 px-4 py-3">
                <SectionLabel>Combined 24h Volume</SectionLabel>
                <div className="mt-1 font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums sm:text-xl">
                  {kpis.totalVol > 0 ? (
                    <AnimatedNumber value={kpis.totalVol} formatter={(v) => formatUsdCompact(v)} />
                  ) : loading ? (
                    <div className="mt-1 h-6 w-24 animate-pulse rounded-[5px] bg-white/[0.08]" />
                  ) : (
                    '—'
                  )}
                </div>
              </div>

              <div className="min-w-0 px-4 py-3">
                <SectionLabel>Top {tfMeta.label} Leader</SectionLabel>
                <div className="mt-1 flex min-w-0 items-baseline justify-between gap-2">
                  {kpis.leader ? (
                    <>
                      <span
                        className={`truncate text-sm font-semibold sm:text-base ${
                          getSectorTheme(kpis.leader.id, theme).textClass
                        }`}
                      >
                        {kpis.leader.label}
                      </span>
                      {kpis.leaderPct !== null && (
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                            kpis.leaderPct >= 0 ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'
                          }`}
                        >
                          <AnimatedNumber value={kpis.leaderPct} formatter={(v) => formatSignedPct(v, 1)} />
                        </span>
                      )}
                    </>
                  ) : loading ? (
                    <div className="mt-1 flex w-full items-center justify-between gap-2">
                      <div className="h-5 w-24 animate-pulse rounded-[5px] bg-white/[0.08]" />
                      <div className="h-5 w-14 animate-pulse rounded-[5px] bg-[#34D399]/15" />
                    </div>
                  ) : (
                    <span className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">—</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Market Share Bar */}
          <MarketShareBar
            sectors={sectors}
            selectedSectorId={selectedSector?.id || null}
            onSelectSector={handleSelectSector}
            timeframe={timeframe}
            anomalyFilter={anomalyFilter}
            theme={theme}
            loading={loading}
          />
        </section>

        {/* SECTION 2: RADAR & ROTATION (Bubble Map 2/3 + Today's Rotation 1/3) */}
        <section id="radar" className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-stretch">
          <div className="min-w-0 lg:col-span-8 flex [&>section]:flex-1">
            <SectorRadarMap
              sectors={sectors}
              selectedSectorId={selectedSector?.id || null}
              onSelectSector={handleSelectSector}
              timeframe={timeframe}
              onTimeframeChange={setTimeframe}
              bubbleMetric={bubbleMetric}
              onBubbleMetricChange={setBubbleMetric}
              anomalyFilter={anomalyFilter}
              onAnomalyFilterChange={setAnomalyFilter}
              quadrantPair={quadrantPair}
              onQuadrantPairChange={setQuadrantPair}
              loading={loading}
              theme={theme}
            />
          </div>

          <div id="rotation" className="min-w-0 lg:col-span-4 flex [&>section]:flex-1">
            <TodaysRotationCard
              sectors={sectors}
              timeframe={timeframe}
              anomalyFilter={anomalyFilter}
              updatedAt={radar?.updatedAt || ''}
              selectedSectorId={selectedSector?.id || null}
              onSelectSector={handleSelectSector}
              loading={loading}
              theme={theme}
            />
          </div>
        </section>

        {/* SECTION 3: TOKENS (Sector Token Inspector) */}
        <section id="tokens">
          <SectorTokenInspector
            sector={selectedSector}
            sectors={sectors}
            onSelectSector={handleSelectSector}
            timeframe={timeframe}
            anomalyFilter={anomalyFilter}
            theme={theme}
            radarLoading={loading}
          />
        </section>

        {/* SECTION 4: DEX (Solana DEX Pulse) */}
        <section id="dex">
          <SolanaDexPulse pools={pools} updatedAt={poolsUpdatedAt} loading={poolsLoading} />
        </section>
      </main>

      {/* Fixed Mobile Bottom Navigation Bar (< 768px) with signature colored icons */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 h-15 bg-[var(--bg-header)] border-t border-[rgba(255,255,255,0.1)] px-2 flex items-center justify-around backdrop-blur-lg">
        {[
          { id: 'overview', label: 'Overview', icon: Layers, color: '#06B6D4' },
          { id: 'radar', label: 'Radar', icon: Compass, color: '#8B5CF6' },
          { id: 'rotation', label: 'Rotation', icon: Activity, color: '#F59E0B' },
          { id: 'tokens', label: 'Tokens', icon: Database, color: '#10B981' },
          { id: 'dex', label: 'DEX', icon: TrendingUp, color: '#EC4899' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => scrollToSection(tab.id)}
              style={
                isActive
                  ? {
                      borderColor: `${tab.color}60`,
                      backgroundColor: `${tab.color}20`,
                      boxShadow: `0 0 10px ${tab.color}35`,
                    }
                  : undefined
              }
              className={`flex flex-col items-center justify-center min-w-[50px] min-h-[44px] px-2 py-1 rounded-[8px] border transition-all cursor-pointer ${
                isActive
                  ? 'border font-semibold scale-105'
                  : 'border-transparent text-[#8A8F98] hover:text-[#D4D4D8]'
              }`}
            >
              <Icon className="h-4 w-4" style={{ color: tab.color }} />
              <span
                className="text-[10px] mt-0.5 tracking-tight"
                style={{ color: isActive ? tab.color : undefined }}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
