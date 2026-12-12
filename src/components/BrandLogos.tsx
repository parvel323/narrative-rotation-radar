import { useState } from 'react';

export function RadarBrandLogo({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id="nrr-grad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id="nrr-sweep" x1="16" y1="5.5" x2="25.5" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id="nrr-dot-glow" cx="22.2" cy="11.2" r="4.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="8" fill="#090D16" stroke="url(#nrr-grad)" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="10.5" stroke="url(#nrr-grad)" strokeOpacity="0.28" strokeWidth="1.15" />
      <circle cx="16" cy="16" r="6" stroke="url(#nrr-grad)" strokeOpacity="0.5" strokeWidth="1.15" strokeDasharray="3 2.5" />
      <path d="M16 16V5.5A10.5 10.5 0 0 1 25.1 10.8L16 16Z" fill="url(#nrr-sweep)" />
      <line x1="16" y1="16" x2="24.5" y2="10.2" stroke="url(#nrr-grad)" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="22.2" cy="11.2" r="4" fill="url(#nrr-dot-glow)" />
      <circle cx="22.2" cy="11.2" r="1.9" fill="#22D3EE" />
      <circle cx="16" cy="16" r="2" fill="url(#nrr-grad)" />
    </svg>
  );
}

export function SolanaLogo({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 397 311"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 ${className}`}
    >
      <path
        d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h313.7c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7zM64.6 3.8C67 1.4 70.3 0 73.8 0h313.7c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8zM332.4 120.8c-2.4-2.4-5.7-3.8-9.2-3.8H9.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h313.7c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z"
        fill="url(#solana-grad)"
      />
      <defs>
        <linearGradient id="solana-grad" x1="16.5" y1="292.9" x2="380.5" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9945FF" />
          <stop offset="0.5" stopColor="#8752F3" />
          <stop offset="1" stopColor="#14F195" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function GeckoTerminalLogo({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="11" fill="#0D2E2B" stroke="#14B8A6" strokeWidth="1.5" />
      <path
        d="M7 14.5L10.5 8L14 13L17 9.5"
        stroke="#14B8A6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="9.5" r="1.5" fill="#5EEAD4" />
    </svg>
  );
}

export function XTwitterLogo({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 ${className}`}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function GitHubLogo({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 ${className}`}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export function DexBrandBadge({ dexName }: { dexName: string }) {
  const norm = dexName.toLowerCase().trim();

  if (norm.includes('raydium')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-[#00C2FF]/10 text-[#00C2FF] border border-[#00C2FF]/30">
        <span className="h-2 w-2 rounded-full bg-[#00C2FF] shadow-[0_0_6px_#00C2FF]" />
        <span>Raydium</span>
      </span>
    );
  }

  if (norm.includes('orca')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-[#FFB800]/10 text-[#FFB800] border border-[#FFB800]/30">
        <span className="h-2 w-2 rounded-full bg-[#FFB800] shadow-[0_0_6px_#FFB800]" />
        <span>Orca</span>
      </span>
    );
  }

  if (norm.includes('meteora')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-[#FE4365]/10 text-[#FE4365] border border-[#FE4365]/30">
        <span className="h-2 w-2 rounded-full bg-[#FE4365] shadow-[0_0_6px_#FE4365]" />
        <span>Meteora</span>
      </span>
    );
  }

  if (norm.includes('pump')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
        <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981]" />
        <span>Pump.fun</span>
      </span>
    );
  }

  if (norm.includes('jupiter')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30">
        <span className="h-2 w-2 rounded-full bg-[#F59E0B] shadow-[0_0_6px_#F59E0B]" />
        <span>Jupiter</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-medium bg-[#14F195]/10 text-[#14F195] border border-[#14F195]/20">
      <span className="h-1.5 w-1.5 rounded-full bg-[#14F195]" />
      <span>{dexName}</span>
    </span>
  );
}
