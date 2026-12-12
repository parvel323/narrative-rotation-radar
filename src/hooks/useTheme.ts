import { useEffect, useState } from 'react';

export type AppThemeId = 'midnight' | 'dark' | 'light';

export const THEME_STORAGE_KEY = 'solana-radar-theme';

export interface ThemeOption {
  id: AppThemeId;
  name: string;
  description: string;
  dotBg: string;
  dotBorder: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep navy gradient with soft Solana glow washes',
    dotBg: 'linear-gradient(135deg, #0F1630 0%, #0B1124 100%)',
    dotBorder: '#24305A',
  },
  {
    id: 'dark',
    name: 'Dark',
    description: 'Near-black terminal with hairline borders',
    dotBg: '#0A0A0B',
    dotBorder: '#1F1F23',
  },
  {
    id: 'light',
    name: 'Light',
    description: 'Clean off-white with crisp high contrast',
    dotBg: '#FFFFFF',
    dotBorder: '#CBD5E1',
  },
];

export function getInitialTheme(): AppThemeId {
  if (typeof window === 'undefined') return 'midnight';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'midnight' || saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // localStorage may be inaccessible in certain iframe modes
  }
  return 'midnight';
}

export function applyThemeToDom(theme: AppThemeId) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  if (theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<AppThemeId>(getInitialTheme);

  const setTheme = (newTheme: AppThemeId) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {
      // Ignored
    }
    applyThemeToDom(newTheme);
  };

  useEffect(() => {
    const current = getInitialTheme();
    applyThemeToDom(current);
  }, []);

  return { theme, setTheme };
}
