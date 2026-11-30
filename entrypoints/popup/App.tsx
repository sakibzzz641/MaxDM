import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { render } from 'preact';
import { useResources } from './hooks/useResources';
import { useSettings } from './hooks/useSettings';
import { useTheme } from './hooks/useTheme';
import { ResourceList } from './components/ResourceList';
import { FilterBar } from './components/FilterBar';
import { BulkActions } from './components/BulkActions';
import { AdvancedGrabberButton } from './components/AdvancedGrabberButton';
import { Header } from './components/Header';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles.css';

interface AppProps {}

export function App({}: AppProps) {
  const { resources, loading, clearTab, downloadAll, copyAll } = useResources();
  const { settings, saveSettings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      setError(event.error);
    };
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (error) {
    return (
      <ErrorBoundary error={error} onReset={() => setError(null)} />
    );
  }

  return (
    <ErrorBoundary fallback={(err) => h('div', { class: 'error-container' }, [
      h('h3', {}, 'Something went wrong'),
      h('pre', { class: 'error-message' }, err?.message || String(err)),
      h('button', { class: 'btn btn-primary', onClick: () => window.location.reload() }, 'Reload Popup')
    ])}>
      <div class="app" data-theme={theme}>
        <Header onThemeToggle={toggleTheme} theme={theme} />
        <FilterBar settings={settings} onSettingsChange={saveSettings} resources={resources} />
        <ResourceList
          resources={resources}
          loading={loading}
          settings={settings}
        />
        <div class="footer-actions">
          <BulkActions
            resources={resources}
            onDownloadAll={downloadAll}
            onCopyAll={copyAll}
            onClear={clearTab}
          />
          <AdvancedGrabberButton />
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;