import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { downloadNow, copyDirectUrl, exportCurl, exportAria2c, exportIdm, exportOnedM } from '../../../shared/downloader';
import type { Resource } from '../../../shared/types';
import { browser } from 'wxt/browser';

const CATEGORY_ICONS: Record<string, string> = {
  video: '🎬',
  audio: '🎵',
  subtitle: '📝',
  image: '🖼️',
  document: '📄',
  compressed: '📦',
  program: '⚙️',
  torrent: '🔗',
  other: '📎',
};

interface ResourceItemProps {
  resource: any;
  settings: any;
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
}

export function ResourceItem({ resource, settings }: ResourceItemProps) {
  const [expanded, setExpanded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadId, setDownloadId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const icon = CATEGORY_ICONS[resource.category] || '📎';

  useEffect(() => {
    if (!downloading || downloadId === null) return;
    const listener = (delta: any) => {
      if (delta.id !== downloadId) return;
      if (delta.state?.current === 'in_progress') {
        setProgress(delta.progress || 0);
      }
      if (delta.state?.current === 'complete') {
        setDownloading(false);
        setDownloadId(null);
        setProgress(100);
      }
      if (delta.state?.current === 'interrupted') {
        setDownloading(false);
        setDownloadId(null);
        setError('Download interrupted');
      }
    };
    browser.downloads.onChanged.addListener(listener);
    return () => browser.downloads.onChanged.removeListener(listener);
  }, [downloading, downloadId]);

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadId(null);
    setError(null);
    try {
      const id = await downloadNow(resource);
      if (typeof id === 'number') {
        setDownloadId(id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    await copyDirectUrl(resource);
  };

  const handleExternal = async (format: string) => {
    let text = '';
    switch (format) {
      case 'curl': text = exportCurl(resource, {} as any); break;
      case 'aria2c': text = exportAria2c(resource, {} as any); break;
      case 'idm': text = exportIdm(resource, {} as any); break;
      case 'onedm': text = exportOnedM(resource, {} as any); break;
      default: text = resource.url;
    }
    await navigator.clipboard.writeText(text);
  };

  const formatSize = (bytes?: number) => {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
  };

  const isExpired = resource.expiresSoon;

  return (
    <li
      class={`resource-item ${expanded ? 'expanded' : ''} ${resource.expiresSoon ? 'expires-soon' : ''}`}
      data-url={resource.url}
      data-category={resource.category}
    >
      <div class="resource-header" onClick={() => setExpanded(!expanded)}>
        <span class="resource-icon">{CATEGORY_ICONS[resource.category] || '📎'}</span>
        <div class="resource-info">
          <span class="resource-name" title={resource.filename}>{resource.filename}</span>
          <span class="resource-url" title={resource.url}>{safeHostname(resource.url)}</span>
        </div>
        <div class="resource-meta">
          <span class="resource-type">{resource.category}</span>
          <span class="resource-size">{formatSize(resource.size)}</span>
          {resource.expiresSoon && <span class="expires-badge">⚠️ Expires soon</span>}
        </div>
        <span class="expand-icon">{expanded ? '▲' : '▼'}</span>
      </div>

      {expanded && (
        <div class="resource-details">
          <div class="detail-row">
            <span class="label">URL:</span>
            <a href={resource.url} target="_blank" rel="noopener" class="resource-url-full">{resource.url}</a>
          </div>
          <div class="detail-row">
            <span class="label">Type:</span>
            <span>{resource.category} {resource.mime ? `(${resource.mime})` : ''}</span>
          </div>
          <div class="detail-row">
            <span class="label">Size:</span>
            <span>{formatSize(resource.size)}</span>
          </div>
          {resource.headers && Object.keys(resource.headers).length > 0 && (
            <div class="detail-row">
              <span class="label">Headers:</span>
              <pre>{JSON.stringify(resource.headers, null, 2)}</pre>
            </div>
          )}

          <div class="actions">
            <button
              class="btn btn-primary"
              onClick={handleDownload}
              disabled={downloading}
            >
              {downloading ? `Downloading ${progress}%` : '⬇ Download Now'}
            </button>
            <button class="btn btn-secondary" onClick={handleCopy}>📋 Copy Link</button>
            <div class="dropdown">
              <button class="btn btn-secondary dropdown-toggle" onClick={(e) => (e.currentTarget as HTMLElement).closest('.dropdown')?.classList.toggle('open')}>
                📤 External ▼
              </button>
              <div class="dropdown-menu">
                <button onClick={() => handleExternal('url')}>📋 Copy Direct URL</button>
                <button onClick={() => handleExternal('curl')}>📋 Copy cURL Command</button>
                <button onClick={() => handleExternal('aria2c')}>📋 Copy aria2c Command</button>
                <button onClick={() => handleExternal('idm')}>🪟 Send to IDM</button>
                <button onClick={() => handleExternal('onedm')}>📱 Send to 1DM/1DM+</button>
              </div>
            </div>
          </div>

          {error && <div class="error-message">Error: {error}</div>}
        </div>
      )}
    </li>
  );
}