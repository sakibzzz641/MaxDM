import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useSettings } from './hooks/useSettings';
import { ThemeToggle } from './components/ThemeToggle';
import { DownloaderSelect } from './components/DownloaderSelect';
import { ExtensionsInput } from './components/ExtensionsInput';
import { DomainsInput } from './components/DomainsInput';
import { SaveButton } from './components/SaveButton';
import { ResetButton } from './components/ResetButton';
import { Toast } from './components/Toast';
import { DEFAULT_SETTINGS } from '../../shared/constants';
import './styles.css';

export function App() {
  const {
    settings,
    loading,
    toast,
    saveSettings,
    resetSettings,
  } = useSettings();

  const [formSettings, setFormSettings] = useState<typeof settings>(settings);

  // Sync form settings when loaded settings change
  useEffect(() => {
    if (!loading) {
      setFormSettings(settings);
    }
  }, [settings, loading]);

  const handleChange = <K extends keyof typeof formSettings>(key: K, value: typeof formSettings[K]) => {
    setFormSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    await saveSettings(formSettings);
  };

  const handleReset = async () => {
    await resetSettings();
    setFormSettings(DEFAULT_SETTINGS);
  };

  return (
    <div class="options-app">
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => {}} />
      )}

      <header class="options-header">
        <h1>MaxDM Settings</h1>
      </header>

      <main class="options-content">
        <section class="settings-section">
          <h2>Appearance</h2>
          <div class="setting-row">
            <label>Theme</label>
            <ThemeToggle
              value={formSettings.theme}
              onChange={v => handleChange('theme', v)}
            />
          </div>
        </section>

        <section class="settings-section">
          <h2>Downloader</h2>
          <div class="setting-row">
            <label>Default External Downloader</label>
            <DownloaderSelect
              value={formSettings.defaultExternalFormat}
              onChange={v => handleChange('defaultExternalFormat', v)}
            />
          </div>
        </section>

        <section class="settings-section">
          <h2>Sniffer</h2>
          <div class="setting-row">
            <label>
              <input
                type="checkbox"
                checked={formSettings.autoScan}
                onChange={(e) => handleChange('autoScan', (e.currentTarget as HTMLInputElement).checked)}
              />
              Auto-sniff on page load
            </label>
          </div>
          <div class="setting-row">
            <label>Minimum File Size</label>
            <div class="size-input-group">
              <input
                class="setting-input size-input"
                type="number"
                min="0"
                step="1024"
                value={formSettings.minSizeBytes}
                onChange={(e) => handleChange('minSizeBytes', parseInt((e.currentTarget as HTMLInputElement).value) || 0)}
              />
              <select
                class="setting-input size-unit"
                value={formSettings.minSizeBytes >= 1024 * 1024 ? 'MB' : 'KB'}
                onChange={(e) => {
                  const unit = (e.currentTarget as HTMLSelectElement).value;
                  const currentKB = formSettings.minSizeBytes / 1024;
                  const currentMB = formSettings.minSizeBytes / (1024 * 1024);
                  if (unit === 'MB') {
                    handleChange('minSizeBytes', Math.round(currentMB * 1024 * 1024));
                  } else {
                    handleChange('minSizeBytes', Math.round(currentKB * 1024));
                  }
                }}
              >
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>
            </div>
            <span class="setting-hint">Ignore files smaller than this (e.g., tracking pixels)</span>
          </div>
        </section>

        <section class="settings-section">
          <h2>Advanced Grabber</h2>
          <div class="setting-row">
            <label>Crawl Depth</label>
            <select
              class="setting-input"
              value={formSettings.grabberDepth}
              onChange={(e) => handleChange('grabberDepth', parseInt((e.currentTarget as HTMLSelectElement).value) as 0 | 1 | 2)}
            >
              <option value={0}>0 (current page only)</option>
              <option value={1}>1 (current + linked pages)</option>
              <option value={2}>2 (recursive 2 levels)</option>
            </select>
          </div>
          <div class="setting-row">
            <label>
              <input
                type="checkbox"
                checked={formSettings.grabberFollowRedirects}
                onChange={(e) => handleChange('grabberFollowRedirects', (e.currentTarget as HTMLInputElement).checked)}
              />
              Follow redirects
            </label>
          </div>
          <div class="setting-row">
            <label>
              <input
                type="checkbox"
                checked={formSettings.grabberIncludeSubdomains}
                onChange={(e) => handleChange('grabberIncludeSubdomains', (e.currentTarget as HTMLInputElement).checked)}
              />
              Include subdomains
            </label>
          </div>
        </section>

        <section class="settings-section">
          <h2>Custom Extensions</h2>
          <div class="setting-row">
            <ExtensionsInput
              value={formSettings.customExtensions}
              onChange={v => handleChange('customExtensions', v)}
            />
          </div>
        </section>

        <section class="settings-section">
          <h2>Ignored Domains</h2>
          <div class="setting-row">
            <DomainsInput
              value={formSettings.ignoredDomains}
              onChange={v => handleChange('ignoredDomains', v)}
            />
          </div>
        </section>

        <section class="settings-section actions">
          <SaveButton onClick={handleSave} disabled={loading} loading={loading} />
          <ResetButton onClick={handleReset} disabled={loading} />
        </section>
      </main>
    </div>
  );
}

export default App;