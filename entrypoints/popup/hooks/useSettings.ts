import { useState, useEffect } from 'preact/hooks';
import { getSettings, setSettings } from '../../../shared/storage';
import type { Settings } from '../../../shared/types';

export function useSettings() {
  const [settings, setSettingsState] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSettings = async () => {
      const s = await getSettings();
      setSettingsState(s);
      setLoading(false);
    };
    loadSettings();
  }, []);

  const saveSettings = async (newSettings: Partial<Settings>) => {
    if (!settings) return;
    const updated = { ...settings, ...newSettings };
    await setSettings(updated);
    setSettingsState(updated);
  };

  return {
    settings: settings!,
    loading,
    saveSettings,
  };
}