import { useState, useCallback, useMemo } from 'preact/hooks';
import type { Resource } from '../../../shared/types';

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
    const allIds = new Set();
    // This would need to be called with the current filtered resources
    // For now, we'll handle it in the parent component
  }, []);

  const clearSelection = useCallback(() => {
    setSelection(new Set());
  }, []);

  const selectedCount = selection.size;

  const totalSelectedSize = 0; // Would need resources to calculate

  return {
    selection,
    toggleSelect,
    selectAll,
    clearSelection,
    selectedCount,
    totalSelectedSize,
  };
}