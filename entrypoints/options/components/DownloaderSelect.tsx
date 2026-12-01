import { h } from 'preact';

interface DownloaderSelectProps {
  value: 'browser' | 'curl' | 'aria2c' | 'idm' | 'onedm';
  onChange: (value: 'browser' | 'curl' | 'aria2c' | 'idm' | 'onedm') => void;
}

export function DownloaderSelect({ value, onChange }: DownloaderSelectProps) {
  const options = [
    { value: 'browser', label: 'Browser Built-in' },
    { value: 'idm', label: 'Internet Download Manager (IDM)' },
    { value: 'onedm', label: '1DM / 1DM+' },
    { value: 'aria2c', label: 'aria2c' },
    { value: 'curl', label: 'cURL' },
  ];

  return (
    <select
      class="setting-input"
      value={value}
      onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value as any)}
    >
      {options.map(opt => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  );
}