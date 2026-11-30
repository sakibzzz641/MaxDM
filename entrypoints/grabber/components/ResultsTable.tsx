import { h } from 'preact';

interface ResultsTableProps {
  resources: any[];
  selection: Set<string>;
  onToggleSelect: (id: string) => void;
  showFullFilename: boolean;
}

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

function formatSize(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function formatDuration(seconds?: number): string {
  if (!seconds) return '—';
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  if (seconds >= 60) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${seconds}s`;
}

export function ResultsTable({ resources, selection, onToggleSelect, showFullFilename }: ResultsTableProps) {
  if (!resources.length) {
    return <div class="results-table empty">No resources found</div>;
  }

  return (
    <table class="results-table">
      <thead>
        <tr>
          <th class="select-col">
            <input type="checkbox" onChange={(e) => {
              // Select all logic handled by parent
            }} />
          </th>
          <th>File</th>
          <th>Type</th>
          <th>Size</th>
          <th>Duration</th>
          <th>URL</th>
        </tr>
      </thead>
      <tbody>
        {resources.map(resource => (
          <tr key={resource.id} class={selection.has(resource.id) ? 'selected' : ''}>
            <td class="select-col">
              <input
                type="checkbox"
                checked={selection.has(resource.id)}
                onChange={() => onToggleSelect(resource.id)}
              />
            </td>
            <td class="filename-col">
              <span class="file-icon">{CATEGORY_ICONS[resource.category] || '📎'}</span>
              <span class={showFullFilename ? 'full-name' : 'truncated-name'}>
                {resource.filename}
              </span>
            </td>
            <td>
              <span class="category-badge">{resource.category}</span>
            </td>
            <td class="size-col">{resource.size ? formatBytes(resource.size) : '—'}</td>
            <td class="duration-col">{resource.duration ? formatDuration(resource.duration) : '—'}</td>
            <td class="url-col">
              <a href={resource.url} target="_blank" rel="noopener" class="resource-url">
                {new URL(resource.url).hostname}
              </a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}