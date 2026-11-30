import { h } from 'preact';

interface BulkActionsProps {
  resources: any[];
  onDownloadAll: () => void;
  onCopyAll: () => void;
  onClear: () => void;
}

export function BulkActions({ resources, onDownloadAll, onCopyAll, onClear }: BulkActionsProps) {
  if (!resources.length) return null;

  return (
    <div class="bulk-actions">
      <button class="btn btn-primary" onClick={onDownloadAll}>
        ⬇ Download All ({resources.length})
      </button>
      <button class="btn btn-secondary" onClick={onCopyAll}>
        📋 Copy All Links
      </button>
      <button class="btn btn-danger" onClick={onClear}>
        🗑 Clear List
      </button>
    </div>
  );
}