import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useResources } from '../hooks/useResources';
import { useSettings } from '../hooks/useSettings';
import type { Category } from 'shared/types';
import { browser } from 'wxt/browser';

const CATEGORIES: { id: Category; label: string; icon: string }[] = [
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
  settings: any;
  onSettingsChange: (settings: any) => void;
  resources: any[];
}

export function FilterBar({ settings, onSettingsChange, resources }: FilterBarProps) {
  const [activeCategory, setActiveCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { resources: allResources } = useResources();

  useEffect(() => {
    const saved = localStorage.getItem('maxdm:activeCategory');
    if (saved && (saved === 'all' || CATEGORIES.some(category => category.id === saved))) {
      setActiveCategory(saved as Category | 'all');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('maxdm:activeCategory', activeCategory);
  }, [activeCategory]);

  const filteredResources = resources.filter(r => {
    if (activeCategory !== 'all' && r.category !== activeCategory) return false;
    if (searchQuery && !r.filename.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !r.url.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const categoryCounts = CATEGORIES.map(cat => {
    const count = resources.filter(r => r.category === cat.id).length;
    return { ...cat, count };
  });

  return (
    <div class="filter-bar">
      <div class="search-box">
        <input
          type="text"
          placeholder="Search resources..."
          value={searchQuery}
          onInput={(e) => setSearchQuery((e.currentTarget as HTMLInputElement).value)}
          class="search-input"
        />
      </div>
      <div class="category-tabs">
        <button
          class={`category-tab ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => setActiveCategory('all')}
        >
          All ({resources.length})
        </button>
        {categoryCounts.map(cat => (
          <button
            key={cat.id}
            class={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat.id)}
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