import { h } from 'preact';

interface FileTypeCheckboxesProps {
  enabledCategories: Record<string, boolean>;
  customExtensions: string[];
  onCategoriesChange: (cats: Record<string, boolean>) => void;
  onCustomChange: (exts: string[]) => void;
}

const CATEGORIES = [
  { id: 'video', label: '🎬 Video' },
  { id: 'subtitle', label: '📝 Subtitle' },
  { id: 'audio', label: '🎵 Audio' },
  { id: 'image', label: '🖼️ Image' },
  { id: 'document', label: '📄 Document' },
  { id: 'compressed', label: '📦 Compressed' },
  { id: 'program', label: '⚙️ Program' },
  { id: 'torrent', label: '🔗 Torrent' },
  { id: 'other', label: '📎 Other' },
];

export function FileTypeCheckboxes({
  enabledCategories,
  customExtensions,
  onCategoriesChange,
  onCustomChange,
}: FileTypeCheckboxesProps) {
  const allChecked = CATEGORIES.every(({ id }) => enabledCategories[id]);

  return (
    <div class="file-type-checkboxes">
      <div class="checkbox-row">
        <label class="checkbox-inline">
          <input
            type="checkbox"
            checked={allChecked}
            onChange={(event) => {
              const checked = (event.currentTarget as HTMLInputElement).checked;
              onCategoriesChange(Object.fromEntries(CATEGORIES.map(({ id }) => [id, checked])));
            }}
          />
          Select All
        </label>
      </div>
      <div class="checkbox-grid">
        {CATEGORIES.map(({ id, label }) => (
          <label key={id} class="checkbox-inline">
            <input
              type="checkbox"
              checked={enabledCategories[id] || false}
              onChange={(event) => {
                const checked = (event.currentTarget as HTMLInputElement).checked;
                onCategoriesChange({ ...enabledCategories, [id]: checked });
              }}
            />
            {label}
          </label>
        ))}
      </div>
      <div class="custom-extensions">
        <label class="checkbox-inline">Custom:</label>
        <input
          type="text"
          class="custom-ext-input"
          value={customExtensions.join(', ')}
          onInput={(event) => {
            const extensions = (event.currentTarget as HTMLInputElement).value
              .split(',')
              .map(extension => extension.trim())
              .filter(Boolean);
            onCustomChange(extensions);
          }}
          placeholder=".srt, .vtt, .ass, .torrent, .exe"
        />
      </div>
    </div>
  );
}