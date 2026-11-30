import { h } from 'preact';

interface ActionButtonsProps {
  selectedCount: number;
  onAddUrls: () => void;
  onDownload: () => void;
  onGrab: () => void;
  onClear: () => void;
  onExport: () => void;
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
      <button class="btn btn-secondary" onClick={() => {}}>
        📤 Export Links ▼
      </button>
    </div>
  );
}