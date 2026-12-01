import { useState, useCallback, useMemo } from 'preact/hooks';
import type { Resource } from 'shared/types';

export function useSelection(resources: Resource[]) {
  const [selection, setSelection] = useState<Set<string>>(new Set());

  const toggleSelect = useCallback((id: string) => {
    setSelection(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelection(new Set(resources.map(resource => resource.id)));
  }, [resources]);

  const clearSelection = useCallback(() => {
    setSelection(new Set());
  }, []);

  const selectedResources = useMemo(() => resources.filter(resource => selection.has(resource.id)), [resources, selection]);
  const selectedCount = selectedResources.length;
  const totalSelectedSize = selectedResources.reduce((total, resource) => total + (resource.size || 0), 0);

  return {
    selection,
    toggleSelect,
    selectAll,
    clearSelection,
    selectedCount,
    totalSelectedSize,
  };
}