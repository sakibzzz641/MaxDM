import type { Resource, Category, FilterState } from './types';

export const filterEngine = {
  applyFilters(
    resources: Resource[],
    filters: FilterState,
    enabledCategories: Record<Category, boolean>
  ): Resource[] {
    return resources.filter(resource => {
      // Category filter
      if (!enabledCategories[resource.category]) return false;

      // Size filters
      if (filters.minSize && resource.size && resource.size < filters.minSize) return false;
      if (filters.maxSize && resource.size && resource.size > filters.maxSize) return false;

      // Duration filters
      if (filters.minDuration && resource.duration && resource.duration < filters.minDuration) return false;
      if (filters.maxDuration && resource.duration && resource.duration > filters.maxDuration) return false;

      // Keyword filters
      const name = resource.filename.toLowerCase();
      for (const kw of filters.excludeKeywords) {
        if (name.includes(kw.toLowerCase())) return false;
      }
      if (filters.includeKeywords.length > 0) {
        let match = false;
        for (const kw of filters.includeKeywords) {
          if (name.includes(kw.toLowerCase())) { match = true; break; }
        }
        if (!match) return false;
      }

      return true;
    });
  },

  sortResources(
    resources: Resource[],
    sortBy: FilterState['sortBy'],
    sortOrder: FilterState['sortOrder']
  ): Resource[] {
    return [...resources].sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'size':
          comparison = (a.size || 0) - (b.size || 0);
          break;
        case 'name':
          comparison = a.filename.localeCompare(b.filename);
          break;
        case 'type':
          comparison = a.category.localeCompare(b.category);
          break;
        case 'duration':
          comparison = (a.duration || 0) - (b.duration || 0);
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  },

  computeCounters(
    resources: Resource[],
    selected: Set<string>
  ): { total: number; selected: number; totalSize: number; selectedSize: number } {
    let totalSize = 0;
    let selectedSize = 0;
    let selectedCount = 0;

    for (const resource of resources) {
      const size = resource.size || 0;
      totalSize += size;
      if (selected.has(resource.id)) {
        selectedCount++;
        selectedSize += size;
      }
    }

    return {
      total: resources.length,
      selected: selectedCount,
      totalSize,
      selectedSize,
    };
  },

  parseDuration(input: string): number {
    let totalSeconds = 0;
    const regex = /(\d+)([hms])/g;
    let match;
    while ((match = regex.exec(input)) !== null) {
      const value = parseInt(match[1], 10);
      switch (match[2]) {
        case 'h': totalSeconds += value * 3600; break;
        case 'm': totalSeconds += value * 60; break;
        case 's': totalSeconds += value; break;
      }
    }
    return totalSeconds;
  },

  formatDuration(seconds: number): string {
    if (seconds >= 3600) {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      if (minutes > 0) return `${hours}h ${minutes}m`;
      return `${hours}h`;
    }
    if (seconds >= 60) {
      const minutes = Math.floor(seconds / 60);
      const secs = seconds % 60;
      if (secs > 0) return `${minutes}m ${secs}s`;
      return `${minutes}m`;
    }
    return `${seconds}s`;
  },
};