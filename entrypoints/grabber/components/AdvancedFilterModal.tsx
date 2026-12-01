import { h } from 'preact';

interface AdvancedFilterModalProps {
  filters: any;
  onChange: (filters: any) => void;
  onClose: () => void;
}

export function AdvancedFilterModal({ filters, onChange, onClose }: AdvancedFilterModalProps) {
  return (
    <div class="modal-overlay" onClick={onClose}>
      <div class="modal" onClick={(e) => e.stopPropagation()}>
        <div class="modal-header">
          <h3>Advanced Filters</h3>
          <button class="btn btn-icon" onClick={onClose}>✕</button>
        </div>
        <div class="modal-body">
          <div class="filter-section">
            <h4>Size Range</h4>
            <div class="filter-row">
              <label>Min Size:</label>
              <input
                type="number"
                value={filters.minSize || 0}
                onChange={(e) => onChange({ ...filters, minSize: parseFloat((e.currentTarget as HTMLInputElement).value) || 0 })}
                min={0}
                step="1024"
              />
              <label>Max Size:</label>
              <input
                type="number"
                value={filters.maxSize || ''}
                onChange={(e) => onChange({ ...filters, maxSize: parseFloat((e.currentTarget as HTMLInputElement).value) || Infinity })}
                min={0}
                step="1024"
              />
            </div>
          </div>

          <div class="filter-section">
            <h4>Duration Range</h4>
            <div class="filter-row">
              <label>Min Duration (sec):</label>
              <input
                type="number"
                value={filters.minDuration || 0}
                onChange={(e) => onChange({ ...filters, minDuration: parseFloat((e.currentTarget as HTMLInputElement).value) || 0 })}
                min={0}
              />
              <label>Max Duration (sec):</label>
              <input
                type="number"
                value={filters.maxDuration || ''}
                onChange={(e) => onChange({ ...filters, maxDuration: parseFloat((e.currentTarget as HTMLInputElement).value) || Infinity })}
                min={0}
              />
            </div>
          </div>

          <div class="filter-section">
            <h4>Keywords</h4>
            <div class="filter-row">
              <label>Include:</label>
              <input
                type="text"
                value={filters.includeKeywords?.join(', ') || ''}
                onChange={(e) => onChange({ ...filters, includeKeywords: (e.currentTarget as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean) })}
                placeholder="video, 1080p, h264"
              />
            </div>
            <div class="filter-row">
              <label>Exclude:</label>
              <input
                type="text"
                value={filters.excludeKeywords?.join(', ') || ''}
                onChange={(e) => onChange({ ...filters, excludeKeywords: (e.currentTarget as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean) })}
                placeholder="ad, tracker, banner, sample"
              />
            </div>
          </div>

          <div class="filter-section">
            <h4>Sorting</h4>
            <div class="filter-row">
              <label>Sort by:</label>
              <select
                value={filters.sortBy}
                onChange={(e) => onChange({ ...filters, sortBy: (e.currentTarget as HTMLSelectElement).value })}
              >
                <option value="size">Size</option>
                <option value="name">Name</option>
                <option value="type">Type</option>
                <option value="duration">Duration</option>
              </select>
              <label>Order:</label>
              <select
                value={filters.sortOrder}
                onChange={(e) => onChange({ ...filters, sortOrder: (e.currentTarget as HTMLSelectElement).value })}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </div>
          </div>

          <div class="filter-section">
            <label class="checkbox-inline">
              <input
                type="checkbox"
                checked={filters.showFullFilename}
                onChange={(e) => onChange({ ...filters, showFullFilename: (e.currentTarget as HTMLInputElement).checked })}
              />
              Show full filename
            </label>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onClick={onClose}>Close</button>
          <button class="btn btn-primary" onClick={() => onChange({ ...filters, minSize: 0, maxSize: Infinity, minDuration: 0, maxDuration: Infinity, includeKeywords: [], excludeKeywords: [], sortBy: 'size', sortOrder: 'desc', showFullFilename: false })}>Reset</button>
          <button class="btn btn-primary" onClick={onClose}>Apply</button>
        </div>
      </div>
    </div>
  );
}