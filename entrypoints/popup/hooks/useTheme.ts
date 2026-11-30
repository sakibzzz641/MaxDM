import { useState, useEffect } from 'preact/hooks';
import { getSettings, setSettings } from '../../../shared/storage';
import type { Settings } from '../../../shared/types';

export function useTheme() {
  const [theme, setThemeState] = useState<Settings['theme']>('system');
  const [settings, setSettingsState] = useState<Settings | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      const s = await getSettings();
      setSettingsState(s);
      setThemeState(s.theme);
    };
    loadSettings();
  }, []);

  const applyTheme = (theme: Settings['theme']) => {
    const root = document.documentElement;
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else {
      root.setAttribute('data-theme', theme);
    }
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = async () => {
    const themes: Settings['theme'][] = ['light', 'dark', 'system'];
    const currentIndex = themes.indexOf(theme);
    const nextTheme = themes[(currentIndex + 1) % themes.length];
    setThemeState(nextTheme);

    const settings = await getSettings();
    await setSettings({ ...settings, theme: nextTheme });
  };

  return {
    theme,
    toggleTheme,
  };
}