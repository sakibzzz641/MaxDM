import { h } from 'preact';

interface SelectionToolbarProps {
  total: number;
  selected: number;
  totalSize: number;
  showFullFilename: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
}

export function SelectionToolbar({
  total,
  selected,
  totalSize,
  showFullFilename,
  onSelectAll,
  onClearSelection
}: SelectionToolbarProps) {
  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
  };

  return (
    <div class="selection-toolbar">
      <label class="checkbox-inline select-all">
        <input
          type="checkbox"
          onChange={(e) => (e.currentTarget as HTMLInputElement).checked ? onSelectAll() : onClearSelection()}
        />
        SELECT ALL ({selected} / {total})
      </label>
      <span class="size-info">Total size: {totalSize > 0 ? formatBytes(totalSize) : '—'}</span>
      <label class="checkbox-inline">
        <input type="checkbox" />
        Show full filename
      </label>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}