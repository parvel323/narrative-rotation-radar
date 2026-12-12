import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { THEME_OPTIONS, type AppThemeId } from '../hooks/useTheme';

interface ThemeSwitcherProps {
  currentTheme: AppThemeId;
  onThemeChange: (theme: AppThemeId) => void;
}

export function ThemeSwitcher({ currentTheme, onThemeChange }: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close when tapping outside or pressing Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative inline-block text-left">
      <button
        type="button"
        aria-label="Change theme"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Change theme (Midnight, Dark, Light)"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#A78BFA] transition-all hover:border-[#8B5CF6]/60 hover:bg-[#8B5CF6]/20 hover:text-white hover:shadow-[0_0_10px_rgba(139,92,246,0.25)] cursor-pointer shrink-0"
      >
        <Palette className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 top-full mt-2 z-[9999] w-48 rounded-[10px] border border-[rgba(255,255,255,0.12)] bg-[#0C101A] p-1.5 shadow-2xl animate-fade-in backdrop-blur-md"
        >
          <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase text-[#8A8F98]">
            Color Theme
          </div>
          <div className="space-y-1">
            {THEME_OPTIONS.map((opt) => {
              const active = currentTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  role="menuitem"
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onThemeChange(opt.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs font-medium transition-all cursor-pointer text-left border ${
                    active
                      ? 'border-[#F5B841]/50 bg-[#F5B841]/15 text-white font-semibold shadow-[0_0_8px_rgba(245,184,65,0.2)]'
                      : 'border-transparent text-[#A1A1AA] hover:border-white/10 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0 shadow-xs"
                      style={{
                        background: opt.dotBg,
                        border: `1.5px solid ${opt.dotBorder}`,
                      }}
                      aria-hidden="true"
                    />
                    <span>{opt.name}</span>
                  </span>
                  {active && (
                    <Check className="h-3.5 w-3.5 text-[#F5B841] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
