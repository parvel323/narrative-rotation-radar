import { useState } from 'react';
import { Activity, ArrowRight, Compass, Download, TrendingUp } from 'lucide-react';
import { RadarBrandLogo, SolanaLogo, XTwitterLogo } from './BrandLogos';
import { CoinGeckoLogo } from './CoinGeckoLogo';
import { CREATOR_AVATAR_URL, CREATOR_PROFILE_URL } from './CreatorWatermark';

interface WelcomeScreenProps {
  onEnter: () => void;
  isDataReady?: boolean;
}

const FEATURE_PILLS = [
  { label: 'Sector Bubble Map', icon: Compass, color: '#06B6D4' },
  { label: '1H–1Y Rotation Quadrant', icon: Activity, color: '#F59E0B' },
  { label: 'Live DEX Pulse', icon: TrendingUp, color: '#10B981' },
  { label: 'Shareable PNG Snapshot', icon: Download, color: '#8B5CF6' },
] as const;

export function WelcomeScreen({ onEnter, isDataReady = false }: WelcomeScreenProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#07090F] text-[#F4F4F5] flex flex-col justify-between selection:bg-[#06B6D4]/30 selection:text-white">
      {/* Ambient Obsidian Glow & Concentric Radar Rings Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Radial cyan & violet top/center ambient glow */}
        <div
          className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 h-[780px] w-[1100px] rounded-full opacity-90"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(6, 182, 212, 0.14) 0%, rgba(139, 92, 246, 0.09) 38%, rgba(7, 9, 15, 0) 72%)',
          }}
        />

        {/* Subtle geometric radar grid & concentric rings */}
        <svg
          className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 w-[920px] h-[920px] max-w-none opacity-[0.42]"
          viewBox="0 0 800 800"
          fill="none"
        >
          <defs>
            <radialGradient id="welcome-radar-sweep" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.16" />
              <stop offset="65%" stopColor="#8B5CF6" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#07090F" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="welcome-ring-grad" x1="120" y1="120" x2="680" y2="680" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.32" />
              <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          <circle cx="400" cy="400" r="360" fill="url(#welcome-radar-sweep)" />
          <circle cx="400" cy="400" r="130" stroke="url(#welcome-ring-grad)" strokeWidth="1" strokeDasharray="4 6" />
          <circle cx="400" cy="400" r="225" stroke="url(#welcome-ring-grad)" strokeWidth="1" />
          <circle cx="400" cy="400" r="320" stroke="url(#welcome-ring-grad)" strokeWidth="1" strokeOpacity="0.55" />
          <circle cx="400" cy="400" r="395" stroke="#ffffff" strokeOpacity="0.04" strokeWidth="1" />

          {/* Subtle axis hairlines */}
          <line x1="400" y1="20" x2="400" y2="780" stroke="#ffffff" strokeOpacity="0.035" strokeWidth="1" />
          <line x1="20" y1="400" x2="780" y2="400" stroke="#ffffff" strokeOpacity="0.035" strokeWidth="1" />
        </svg>
      </div>

      {/* Top Spacer for vertical optical balance */}
      <div className="h-4 sm:h-6 shrink-0" />

      {/* Center Hero Block */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 py-8 text-center sm:px-8">
        {/* Custom Radar SVG Logo + Eyebrow Pill */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex items-center justify-center">
            <div
              className="absolute -inset-3 rounded-2xl blur-xl opacity-55"
              style={{
                background: 'linear-gradient(135deg, rgba(6,182,212,0.45), rgba(139,92,246,0.4))',
              }}
              aria-hidden="true"
            />
            <RadarBrandLogo
              size={60}
              className="relative rounded-[14px] shadow-[0_0_28px_rgba(6,182,212,0.28)]"
            />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#06B6D4]/30 bg-[#0D1322]/90 px-3.5 py-1.5 text-[11px] font-mono font-semibold tracking-[0.14em] text-[#A5F3FC] shadow-[0_0_20px_rgba(6,182,212,0.12)] backdrop-blur-md">
            <span
              className={`h-2 w-2 rounded-full ${
                isDataReady ? 'bg-[#14F195] shadow-[0_0_8px_#14F195]' : 'bg-[#06B6D4] shadow-[0_0_8px_#06B6D4]'
              }`}
              aria-hidden="true"
            />
            <span>WELCOME · LIVE SOLANA DATA</span>
          </div>
        </div>

        {/* Main Headline */}
        <h1
          className="mt-6 max-w-3xl text-balance font-bold tracking-tight text-white"
          style={{
            fontSize: 'clamp(2.05rem, 4.4vw, 3.5rem)',
            lineHeight: 1.08,
            letterSpacing: '-0.02em',
          }}
        >
          <span className="bg-gradient-to-r from-[#F8FAFC] via-[#BAE6FD] to-[#C4B5FD] bg-clip-text text-transparent">
            NARRATIVE ROTATION RADAR
          </span>
        </h1>

        {/* Tagline */}
        <p className="mt-4 max-w-2xl text-balance text-base font-medium leading-relaxed text-[#E4E4E7] sm:text-xl">
          Track narratives. Spot rotations. Understand what is moving across Solana.
        </p>

        {/* Sub-copy */}
        <p className="mt-3 max-w-xl text-balance text-sm leading-relaxed text-[#94A3B8] sm:text-[15px]">
          A real-time analytics tool built to help you follow changing narratives and discover where capital and attention are shifting.
        </p>

        {/* Primary CTA */}
        <div className="mt-8 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onEnter}
            className="group relative inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-[12px] border border-[#22D3EE]/50 px-7 py-3 text-sm font-bold tracking-[0.06em] text-white transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07090F] cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #0891B2 0%, #2563EB 52%, #7C3AED 100%)',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.22), 0 0 28px rgba(6, 182, 212, 0.35), 0 10px 25px rgba(0, 0, 0, 0.45)',
            }}
          >
            <span>ENTER RADAR</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>

          <span className="text-xs font-medium tracking-wide text-[#8A8F98]">
            Explore the project · No login required
          </span>
        </div>

        {/* 4 Compact Feature Pills */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {FEATURE_PILLS.map((pill) => {
            const Icon = pill.icon;
            return (
              <div
                key={pill.label}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0D111C]/80 px-3.5 py-2 text-xs font-medium text-[#D4D4D8] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md whitespace-nowrap"
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full shrink-0"
                  style={{ backgroundColor: `${pill.color}20` }}
                >
                  <Icon className="h-3 w-3" style={{ color: pill.color }} />
                </span>
                <span>{pill.label}</span>
              </div>
            );
          })}
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-5 pt-3 sm:px-8 sm:pb-6">
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs text-[#8A8F98] sm:flex-row">
          {/* Left: Built by Pavel */}
          <div className="inline-flex items-center gap-2">
            <span>Built by</span>
            <a
              href={CREATOR_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 rounded-[7px] border border-white/10 bg-white/[0.03] px-2.5 py-1 transition-colors hover:border-[#F5B841]/45 hover:bg-white/[0.05]"
            >
              <span className="relative flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#F5B841]/75 bg-[#111113]">
                {!avatarFailed ? (
                  <img
                    src={CREATOR_AVATAR_URL}
                    alt="Pavel"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-mono text-[10px] font-semibold text-white">P</span>
                )}
              </span>
              <span className="font-semibold text-white transition-colors group-hover:text-[#F5B841]">
                Pavel
              </span>
              <XTwitterLogo size={11} className="text-[#8A8F98] transition-colors group-hover:text-white" />
            </a>
          </div>

          {/* Right: Powered by CoinGecko API · Solana */}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-[8px] border border-white/[0.08] bg-[#0B0F1A]/80 px-3 py-1.5 font-mono text-[11px] text-[#A1A1AA]">
            <span>Powered by</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#8DC63F]">
              <CoinGeckoLogo size={15} />
              <span>CoinGecko API</span>
            </span>
            <span className="text-[#52525B]" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#E4E4E7]">
              <SolanaLogo size={14} />
              <span>Solana</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
