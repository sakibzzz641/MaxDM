import { h } from 'preact';

interface FileTypeCheckboxesProps {
  enabledCategories: Record<string, boolean>;
  customExtensions: string[];
  onCategoriesChange: (cats: Record<string, boolean>) => void;
  onCustomChange: (exts: string[]) => void;
}

const CATEGORIES = [
  { id: 'video', label: 'Video', icon: '🎬' },
  { id: 'subtitle', label: 'Subtitle', icon: '📝' },
  { id: 'audio', label: 'Audio', icon: '🎵' },
  { id: 'image', label: 'Image', icon: '🖼️' },
  { id: 'document', label: 'Document', icon: '📄' },
  { id: 'compressed', label: 'Compressed', icon: '📦' },
  { id: 'program', label: 'Program', icon: '⚙️' },
  { id: 'torrent', label: 'Torrent', icon: '🔗' },
  { id: 'other', label: 'Other', icon: '📎' },
];

export function FileTypeCheckboxes({
  enabledCategories,
  customExtensions,
  onCategoriesChange,
  onCustomChange
}: FileTypeCheckboxesProps) {
  const handleCategoryChange = (id: string, checked: boolean) => {
    onCategoriesChange({ ...enabledCategories, [id]: checked });
  };

  const allChecked = Object.values(enabledCategories).every(v => v);
  const handleAllChange = (checked: boolean) => {
    const newCats: Record<string, boolean> = {};
    CATEGORIES.forEach(cat => {
      newCats[cat.id] = checked;
    });
    onCategoriesChange(newCats);
  };

  const handleCustomChange = (e: any) => {
    const exts = e.target.value
      .split(',')
      .map((e: string) => e.trim())
      .filter(Boolean);
    // onCustomChange(exts);
  };

  return (
    <div class="file-type-checkboxes">
      <div class="checkbox-row">
        <label class="checkbox-inline">
          <input type="checkbox" checked={Object.values(enabledCategories).every(v => v)} onChange={(e) => onCategoriesChange(Object.fromEntries(Object.keys(e.target.checked ? {video: true, subtitle: true, audio: true, image: true, document: true, compressed: true, program: true, torrent: true, other: true} : {})))} />
          Select All
        </label>
      </div>
      <div class="checkbox-grid">
        {[
          { id: 'video', label: '🎬 Video' },
          { id: 'subtitle', label: '📝 Subtitle' },
          { id: 'audio', label: '🎵 Audio' },
          { id: 'image', label: '🖼️ Image' },
          { id: 'document', label: '📄 Document' },
          { id: 'compressed', label: '📦 Compressed' },
          { id: 'program', label: '⚙️ Program' },
          { id: 'torrent', label: '🔗 Torrent' },
          { id: 'other', label: '📎 Other' },
        ].map(cat => (
          <label key={cat.id} class="checkbox-inline">
            <input
              type="checkbox"
              checked={enabledCategories[cat.id] || false}
              onChange={(e) => {
                const newCats = { ...enabledCategories, [cat.id]: e.target.checked };
                // Note: onCategoriesChange is passed as prop
              }}
            />
            {cat.label}
          </label>
        ))}
      </div>
      <div class="custom-extensions">
        <label class="checkbox-inline">
          <input type="checkbox" />
          Custom:
        </label>
        <input
          type="text"
          class="custom-ext-input"
          placeholder=".srt, .vtt, .ass, .torrent, .exe"
        />
      </div>
    </div>
  );
}