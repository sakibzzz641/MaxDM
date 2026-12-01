import { useState, useEffect, useCallback } from 'preact/hooks';
import { getSettings, setSettings } from 'shared/storage';
import { DEFAULT_SETTINGS } from 'shared/constants';
import type { Settings } from 'shared/types';

export function useSettings() {
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const saved = await getSettings();
      setSettingsState(saved);
    } catch (err) {
      console.error('[MaxDM Options] Failed to load settings:', err);
      setToast({ message: 'Failed to load settings', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  const saveSettings = useCallback(async (newSettings: Settings) => {
    try {
      await setSettings(newSettings);
      setSettingsState(newSettings);
      setToast({ message: 'Settings saved', type: 'success' });
    } catch (err) {
      console.error('[MaxDM Options] Failed to save settings:', err);
      setToast({ message: 'Failed to save settings', type: 'error' });
    }
  }, []);

  const resetSettings = useCallback(async () => {
    try {
      await setSettings(DEFAULT_SETTINGS);
      setSettingsState(DEFAULT_SETTINGS);
      setToast({ message: 'Settings reset to defaults', type: 'success' });
    } catch (err) {
      console.error('[MaxDM Options] Failed to reset settings:', err);
      setToast({ message: 'Failed to reset settings', type: 'error' });
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  return {
    settings,
    loading,
    toast,
    saveSettings,
    resetSettings,
    showToast,
  };
}