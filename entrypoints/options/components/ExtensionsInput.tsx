import { h } from 'preact';

interface ExtensionsInputProps {
  value: string[];
  onChange: (value: string[]) => void;
}

export function ExtensionsInput({ value, onChange }: ExtensionsInputProps) {
  return (
    <div class="extensions-input">
      <input
        class="setting-input"
        type="text"
        value={value.join(', ')}
        placeholder=".srt, .vtt, .ass, .torrent, .exe"
        onInput={(e) => {
          const extensions = (e.currentTarget as HTMLInputElement).value
            .split(',')
            .map(ext => ext.trim())
            .filter(Boolean);
          onChange(extensions);
        }}
      />
      <span class="setting-hint">Comma-separated (e.g., .srt, .vtt, .ass)</span>
    </div>
  );
}