import { h } from 'preact';
import type { Category, Resource } from 'shared/types';
import { browser } from 'wxt/browser';

export const CATEGORIES: { id: Category; label: string; icon: string }[] = [
  { id: 'video', label: 'Video', icon: '🎬' },
  { id: 'audio', label: 'Audio', icon: '🎵' },
  { id: 'subtitle', label: 'Subtitle', icon: '📝' },
  { id: 'image', label: 'Image', icon: '🖼️' },
  { id: 'document', label: 'Docs', icon: '📄' },
  { id: 'compressed', label: 'Archive', icon: '📦' },
  { id: 'program', label: 'Program', icon: '⚙️' },
  { id: 'torrent', label: 'Torrent', icon: '🔗' },
  { id: 'other', label: 'Other', icon: '📎' },
];

interface FilterBarProps {
  resources: Resource[];
  filteredResources: Resource[];
  activeCategory: Category | 'all';
  searchQuery: string;
  onCategoryChange: (category: Category | 'all') => void;
  onSearchChange: (query: string) => void;
}

export function FilterBar({
  resources,
  filteredResources,
  activeCategory,
  searchQuery,
  onCategoryChange,
  onSearchChange,
}: FilterBarProps) {
  const categoryCounts = CATEGORIES.map(cat => {
    const count = resources.filter(r => r.category === cat.id).length;
    return { ...cat, count };
  });

  return (
    <div class="filter-bar" data-filtered-count={filteredResources.length}>
      <div class="search-box">
        <input
          type="text"
          placeholder="Search resources..."
          value={searchQuery}
          onInput={(e) => onSearchChange((e.currentTarget as HTMLInputElement).value)}
          class="search-input"
        />
      </div>
      <div class="category-tabs">
        <button
          class={`category-tab ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => onCategoryChange('all')}
        >
          All ({resources.length})
        </button>
        {categoryCounts.map(cat => (
          <button
            key={cat.id}
            class={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => onCategoryChange(cat.id)}
          >
            {cat.icon} {cat.label} ({cat.count})
          </button>
        ))}
      </div>
      <div class="settings-toggle">
        <button class="btn btn-sm" onClick={() => browser.runtime.openOptionsPage()}>
          ⚙️ Settings
        </button>
      </div>
    </div>
  );
}