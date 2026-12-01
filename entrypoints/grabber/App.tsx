import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useCrawlState } from './hooks/useCrawlState';
import { useFilterEngine } from './hooks/useFilterEngine';
import { useSelection } from './hooks/useSelection';
import { TargetUrlBar } from './components/TargetUrlBar';
import { DepthSelector } from './components/DepthSelector';
import { FileTypeCheckboxes } from './components/FileTypeCheckboxes';
import { AdvancedFilterModal } from './components/AdvancedFilterModal';
import { ResultsTable } from './components/ResultsTable';
import { SelectionToolbar } from './components/SelectionToolbar';
import { ActionButtons } from './components/ActionButtons';
import { useSettings } from '../popup/hooks/useSettings';
import { useTheme } from '../popup/hooks/useTheme';
import { crawlEngine } from 'shared/crawlEngine';
import { classifyResource } from 'shared/classifier';
import { exportCurl, exportAria2c, exportIdm, exportOnedM } from 'shared/downloader';
import type { GrabberSettings, FilterState, Resource, Category } from 'shared/types';
import { DEFAULT_SETTINGS } from 'shared/constants';
import { browser } from 'wxt/browser';
import './styles.css';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();

  const [grabberSettings, setGrabberSettings] = useState<GrabberSettings>({
    targetUrl: '',
    maxDepth: 1,
    followRedirects: true,
    includeSubdomains: false,
    enabledCategories: DEFAULT_SETTINGS.categories,
    customExtensions: [],
    filters: {
      minSize: 0,
      maxSize: Infinity,
      minDuration: 0,
      maxDuration: Infinity,
      includeKeywords: [],
      excludeKeywords: [],
      sortBy: 'size',
      sortOrder: 'desc',
      showFullFilename: false,
    },
    crawlTimeoutMs: 10000,
    crawlConcurrency: 5,
    crawlMaxPages: 100,
    crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  });

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showAddUrls, setShowAddUrls] = useState(false);
  const [addUrlsText, setAddUrlsText] = useState('');

  const { resources: crawlResults, loading: crawlLoading, startCrawl, stopCrawl, importTabResources } = useCrawlState();
  const { filteredResources, sortResources, applyFilters } = useFilterEngine(crawlResults, grabberSettings.filters, grabberSettings.enabledCategories);
  const { selection, toggleSelect, selectAll, clearSelection, selectedCount, totalSelectedSize } = useSelection(filteredResources);

  const targetUrl = grabberSettings.targetUrl || '';
  const resources = filteredResources;

  useEffect(() => {
    // Initialize target URL and tabId from query params
    const params = new URLSearchParams(window.location.search);
    const url = params.get('url');
    const tabId = params.get('tabId');
    if (url) {
      setGrabberSettings(prev => ({ ...prev, targetUrl: url }));
    }
    if (tabId) {
      const tabIdNum = parseInt(tabId, 10);
      if (!isNaN(tabIdNum)) {
        importTabResources(tabIdNum);
      }
    }
  }, []);

  const handleGrab = () => {
    if (!grabberSettings.targetUrl) return;
    startCrawl({
      ...grabberSettings,
      targetUrl: grabberSettings.targetUrl,
      enabledCategories: grabberSettings.enabledCategories,
      filters: grabberSettings.filters,
    });
  };

  const handleDownload = async () => {
    if (!selectedCount) return;
    const selectedResources = filteredResources.filter(r => selection.has(r.id));
    for (const resource of selectedResources) {
      try {
        // Use browser download API
        await browser.downloads.download({
          url: resource.url,
          filename: resource.filename,
          conflictAction: 'uniquify',
          headers: resource.headers ? Object.entries(resource.headers).map(([name, value]) => ({ name, value })) : undefined,
        });
      } catch (err) {
        console.error('Download failed:', err);
      }
    }
  };

  const handleClear = () => {
    clearSelection();
    setGrabberSettings(prev => ({ ...prev, targetUrl: '' }));
  };

  const handleExport = (format: 'browser' | 'idm' | 'onedm' | 'aria2c' | 'curl' | 'txt') => {
    const selectedResources = filteredResources.filter(r => selection.has(r.id));

    if (format === 'txt') {
      const urls = selectedResources.map(r => r.url).join('\n');
      navigator.clipboard.writeText(urls);
      return;
    }

    const lines: string[] = [];
    for (const resource of filteredResources.filter(r => selection.has(r.id))) {
      switch (format) {
        case 'curl':
          lines.push(exportCurl(resource, settings));
          break;
        case 'aria2c':
          lines.push(exportAria2c(resource, settings));
          break;
        case 'idm':
          lines.push(exportIdm(resource, settings));
          break;
        case 'onedm':
          lines.push(exportOnedM(resource, settings));
          break;
      }
    }
    navigator.clipboard.writeText(lines.join('\n'));
  };

  return (
    <div class="grabber-app" data-theme={document.documentElement.getAttribute('data-theme')}>
      <div class="grabber-header">
        <h1>MaxDM Advanced Grabber</h1>
        <div class="header-actions">
          <button class="btn btn-icon" onClick={toggleTheme} title="Toggle theme">
            {document.documentElement.getAttribute('data-theme') === 'dark' ? '☀️' : '🌙'}
          </button>
          <button class="btn btn-secondary" onClick={() => window.close()}>✕ Close</button>
        </div>
      </div>

      <div class="grabber-toolbar">
        <TargetUrlBar
          url={grabberSettings.targetUrl}
          onUrlChange={(url) => setGrabberSettings(prev => ({ ...prev, targetUrl: url }))}
          onGrab={handleGrab}
          loading={crawlLoading}
        />
        <DepthSelector
          depth={grabberSettings.maxDepth}
          onChange={(depth) => setGrabberSettings(prev => ({ ...prev, maxDepth: depth }))}
        />
      </div>

      <div class="grabber-filters">
        <FileTypeCheckboxes
          enabledCategories={grabberSettings.enabledCategories}
          customExtensions={grabberSettings.customExtensions || []}
          onCategoriesChange={(cats) => setGrabberSettings(prev => ({ ...prev, enabledCategories: cats }))}
          onCustomChange={(exts) => setGrabberSettings(prev => ({ ...prev, customExtensions: exts }))}
        />
        <div class="filter-controls">
          <button class="btn btn-secondary" onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}>
            {showAdvancedFilters ? '▲' : '▼'} Advanced Filters
          </button>
          <label class="checkbox-inline">
            <input
              type="checkbox"
              checked={grabberSettings.filters.showFullFilename}
              onChange={(e) => setGrabberSettings(prev => ({
                ...prev,
                filters: { ...prev.filters, showFullFilename: (e.currentTarget as HTMLInputElement).checked }
              }))}
            />
            Show full filename
          </label>
        </div>
      </div>

      {showAdvancedFilters && (
        <AdvancedFilterModal
          filters={grabberSettings.filters}
          onChange={(filters) => setGrabberSettings(prev => ({ ...prev, filters }))}
          onClose={() => setShowAdvancedFilters(false)}
        />
      )}

      <SelectionToolbar
        total={filteredResources.length}
        selected={selectedCount}
        totalSize={totalSelectedSize}
        showFullFilename={grabberSettings.filters.showFullFilename}
        onSelectAll={selectAll}
        onClearSelection={clearSelection}
      />

      <ResultsTable
        resources={resources}
        selection={selection}
        onToggleSelect={toggleSelect}
        showFullFilename={grabberSettings.filters.showFullFilename}
      />

      <ActionButtons
        selectedCount={selectedCount}
        onAddUrls={() => setShowAddUrls(true)}
        onDownload={handleDownload}
        onGrab={handleGrab}
        onClear={handleClear}
        onExport={handleExport}
        grabLoading={crawlLoading}
      />

      {showAddUrls && (
        <div class="modal-overlay" onClick={() => setShowAddUrls(false)}>
          <div class="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Add URLs manually</h3>
            <textarea
              value={addUrlsText}
              onChange={(e) => setAddUrlsText((e.currentTarget as HTMLTextAreaElement).value)}
              placeholder="Enter URLs (one per line)"
              rows={10}
            />
            <div class="modal-actions">
              <button class="btn btn-secondary" onClick={() => setShowAddUrls(false)}>Cancel</button>
              <button class="btn btn-primary" onClick={() => {
                const urls = addUrlsText.split('\n').map(u => u.trim()).filter(Boolean);
                // Add to crawl results
                setShowAddUrls(false);
                setAddUrlsText('');
              }}>Add URLs</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;