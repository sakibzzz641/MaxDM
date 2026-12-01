import { h } from 'preact';

interface DomainsInputProps {
  value: string[];
  onChange: (value: string[]) => void;
}

export function DomainsInput({ value, onChange }: DomainsInputProps) {
  return (
    <div class="domains-input">
      <input
        class="setting-input"
        type="text"
        value={value.join(', ')}
        placeholder="ads.example.com, tracker.domain.com"
        onInput={(e) => {
          const domains = (e.currentTarget as HTMLInputElement).value
            .split(',')
            .map((d: string) => d.trim().toLowerCase())
            .filter(Boolean);
          onChange(domains);
        }}
      />
      <span class="setting-hint">Comma-separated hostnames to ignore (e.g., ads.example.com)</span>
    </div>
  );
}