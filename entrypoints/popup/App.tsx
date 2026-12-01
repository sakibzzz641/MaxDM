import { h } from 'preact';
import { useState, useEffect, useMemo } from 'preact/hooks';
import { useResources } from './hooks/useResources';
import { useSettings } from './hooks/useSettings';
import { useTheme } from './hooks/useTheme';
import { ResourceList } from './components/ResourceList';
import { FilterBar, CATEGORIES } from './components/FilterBar';
import { BulkActions } from './components/BulkActions';
import { AdvancedGrabberButton } from './components/AdvancedGrabberButton';
import { Header } from './components/Header';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { Category } from 'shared/types';
import './styles.css';

function readSavedCategory(): Category | 'all' {
  try {
    const saved = localStorage.getItem('maxdm:activeCategory');
    if (saved && (saved === 'all' || CATEGORIES.some(c => c.id === saved))) {
      return saved as Category | 'all';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'all';
}

export function App() {
  const { resources, loading, clearTab, downloadAll, copyAll, refresh, rescan } = useResources();
  const { settings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const [error, setError] = useState<Error | null>(null);
  const [activeCategory, setActiveCategory] = useState<Category | 'all'>(readSavedCategory);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('maxdm:activeCategory', activeCategory);
    } catch {
      // Ignore storage access errors
    }
  }, [activeCategory]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter(r => {
      if (activeCategory !== 'all' && r.category !== activeCategory) return false;
      if (q && !r.filename.toLowerCase().includes(q) && !r.url.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [resources, activeCategory, searchQuery]);

  const handleRescan = async () => {
    try {
      await rescan();
    } catch (err) {
      console.error('[MaxDM] Re-scan failed:', err);
    }
  };

  useEffect(() => {
    const handleError = (event: ErrorEvent) => setError(event.error instanceof Error ? event.error : new Error(event.message));
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  return (
    <ErrorBoundary fallback={(err) => h('div', { class: 'error-container' }, [
      h('h3', {}, 'Something went wrong'),
      h('pre', { class: 'error-message' }, error?.message || err?.message || String(err)),
      h('button', { class: 'btn btn-primary', onClick: () => window.location.reload() }, 'Reload Popup')
    ])}>
      <div class="app" data-theme={theme}>
        <Header onThemeToggle={toggleTheme} theme={theme} onRescan={handleRescan} />
        <FilterBar
          resources={resources}
          filteredResources={filteredResources}
          activeCategory={activeCategory}
          searchQuery={searchQuery}
          onCategoryChange={setActiveCategory}
          onSearchChange={setSearchQuery}
        />
        <ResourceList resources={filteredResources} loading={loading} settings={settings} />
        <div class="footer-actions">
          <BulkActions resources={filteredResources} onDownloadAll={downloadAll} onCopyAll={copyAll} onClear={clearTab} />
          <AdvancedGrabberButton />
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;
