import { useMemo } from 'preact/hooks';
import { filterEngine } from '../../../shared/filterEngine';
import type { Resource, FilterState, Category } from '../../../shared/types';

export function useFilterEngine(
  resources: any[],
  filters: any,
  enabledCategories: Record<string, boolean>
) {
  const filteredResources = useMemo(() => {
    return filterEngine.applyFilters(resources, filters, enabledCategories);
  }, [resources, filters, enabledCategories]);

  const sortedResources = useMemo(() => {
    return filterEngine.sortResources(filteredResources, filters.sortBy, filters.sortOrder);
  }, [filteredResources, filters.sortBy, filters.sortOrder]);

  const applyFilters = (newFilters: any) => {
    // This is handled by the parent component state
  };

  return {
    filteredResources: sortedResources,
    sortResources: filterEngine.sortResources,
    applyFilters,
  };
}