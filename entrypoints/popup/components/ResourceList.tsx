import { h } from 'preact';
import { ResourceItem } from './ResourceItem';
import { StreamItem } from './StreamItem';

interface ResourceListProps {
  resources: any[];
  loading: boolean;
  settings: any;
}

export function ResourceList({ resources, loading, settings }: ResourceListProps) {
  if (loading) {
    return <div class="resource-list loading">Scanning for resources...</div>;
  }

  if (!resources.length) {
    return (
      <div class="resource-list empty">
        <div class="empty-state">
          <span class="empty-icon">🔍</span>
          <p>No downloadable resources found</p>
          <p class="hint">Resources will appear here as they're detected</p>
        </div>
      </div>
    );
  }

  return (
    <ul class="resource-list">
      {resources.map(resource =>
        resource.variants ? (
          <StreamItem key={resource.id} resource={resource} />
        ) : (
          <ResourceItem key={resource.id} resource={resource} settings={settings} />
        )
      )}
    </ul>
  );
}