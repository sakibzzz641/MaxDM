import { h } from 'preact';
import { useState } from 'preact/hooks';

interface ActionButtonsProps {
  selectedCount: number;
  onAddUrls: () => void;
  onDownload: () => void;
  onGrab: () => void;
  onClear: () => void;
  onExport: (format: 'browser' | 'idm' | 'onedm' | 'aria2c' | 'curl' | 'txt') => void;
  grabLoading: boolean;
}

export function ActionButtons({
  selectedCount,
  onAddUrls,
  onDownload,
  onGrab,
  onClear,
  onExport,
  grabLoading
}: ActionButtonsProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);

  return (
    <div class="action-buttons">
      <button class="btn btn-secondary" onClick={onAddUrls}>
        ➕ ADD URLs
      </button>
      <button class="btn btn-primary" onClick={onDownload} disabled={selectedCount === 0}>
        ⬇ DOWNLOAD ({selectedCount})
      </button>
      <button class="btn btn-primary grab-btn" onClick={onGrab} disabled={grabLoading}>
        {grabLoading ? '⏳ Grabbing...' : '🔍 GRAB'}
      </button>
      <button class="btn btn-danger" onClick={onClear}>
        🗑 Clear
      </button>
      <div class="dropdown">
        <button
          class="btn btn-secondary dropdown-toggle"
          onClick={(e) => {
            e.stopPropagation();
            setShowExportMenu(!showExportMenu);
          }}
        >
          📤 Export Links ▼
        </button>
        {showExportMenu && (
          <div class="dropdown-menu">
            <button onClick={() => { onExport('idm'); setShowExportMenu(false); }}>📤 Export to IDM</button>
            <button onClick={() => { onExport('onedm'); setShowExportMenu(false); }}>📤 Export to 1DM / 1DM+</button>
            <button onClick={() => { onExport('aria2c'); setShowExportMenu(false); }}>📤 Export as aria2c</button>
            <button onClick={() => { onExport('curl'); setShowExportMenu(false); }}>📤 Export as cURL</button>
            <button onClick={() => { onExport('txt'); setShowExportMenu(false); }}>📤 Export as TXT</button>
          </div>
        )}
      </div>
    </div>
  );
}