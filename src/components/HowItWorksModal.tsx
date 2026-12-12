import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { CoinGeckoLogo } from './CoinGeckoLogo';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ isOpen, onClose }: HowItWorksModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="terminal-panel max-h-[85vh] w-full max-w-lg overflow-y-auto p-5 text-left text-xs leading-relaxed text-[#D4D4D8] sm:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1F1F23] pb-3">
          <div>
            <span className="micro-label text-[#F5B841]">System Architecture</span>
            <h2 id="how-it-works-title" className="mt-0.5 text-base font-semibold text-[#F4F4F5]">
              How Narrative Rotation Radar Works
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-white/10 bg-white/[0.03] text-[#8A8F98] hover:border-white/20 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="mt-4 space-y-4">
          <div>
            <h3 className="font-semibold text-[#F4F4F5]">1. Solana Narrative Universe</h3>
            <p className="mt-1 text-[#A1A1AA]">
              Tracks capital moving across 10 distinct sectors: Solana Memes, Pump.fun, AI Agents,
              AI Memes, DePIN, RWA, Solana DeFi, Liquid Staking, Gaming, and Perpetuals.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F4F4F5]">2. Market-Cap-Weighted Flow</h3>
            <p className="mt-1 text-[#A1A1AA]">
              Sector price changes for 1H, 24H, 7D, 14D, 30D, and 1Y are calculated as the market-cap-weighted
              averages of verified Solana tokens. Outlier anomalies can be dynamically filtered.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F4F4F5]">3. Real-Time Data Pipeline</h3>
            <p className="mt-1 text-[#A1A1AA]">
              Token prices, 24h volume, market capitalizations, and multi-window changes are fetched live
              via the official{' '}
              <span className="inline-flex items-center gap-1.5 align-baseline font-medium text-white">
                <CoinGeckoLogo size={15} />
                <span>CoinGecko API</span>
              </span>
              . Onchain trending pairs are synced with GeckoTerminal.
            </p>
          </div>

          <div className="rounded-[6px] border border-[#1F1F23] bg-[#0A0A0B] p-3 text-[11px] text-[#A1A1AA]">
            <p>
              <strong className="text-[#F5B841]">Attribution:</strong> Powered by{' '}
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F5] hover:text-[#F5B841]"
              >
                <CoinGeckoLogo size={14} />
                <span>CoinGecko API</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              . Built by Pavel for the CoinGecko × Superteam Hackathon. Data only. Not financial advice.
            </p>
          </div>
        </div>

        {/* Footer close button */}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] border border-[#F5B841] bg-[#F5B841] px-5 py-2 text-xs font-bold text-black hover:bg-[#FBBF24] hover:shadow-[0_0_12px_rgba(245,184,65,0.35)] cursor-pointer transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
