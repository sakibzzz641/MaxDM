import { h } from 'preact';

interface DepthSelectorProps {
  depth: number;
  onChange: (depth: number) => void;
}

export function DepthSelector({ depth, onChange }: DepthSelectorProps) {
  return (
    <div class="depth-selector">
      <label class="depth-label">Depth:</label>
      <select value={depth} onChange={(e) => onChange(parseInt((e.currentTarget as HTMLSelectElement).value, 10))} class="depth-select">
        <option value={0}>Depth 0 (current page only)</option>
        <option value={1}>Depth 1 (current + linked pages)</option>
        <option value={2}>Depth 2 (recursive 2 levels)</option>
      </select>
    </div>
  );
}