import { h } from 'preact';

interface TargetUrlBarProps {
  url: string;
  onUrlChange: (url: string) => void;
  onGrab: () => void;
  loading: boolean;
}

export function TargetUrlBar({ url, onUrlChange, onGrab, loading }: TargetUrlBarProps) {
  return (
    <div class="target-url-bar">
      <input
        type="url"
        class="url-input"
        value={url}
        onInput={(e) => onUrlChange(e.target.value)}
        placeholder="Enter target URL (e.g., https://example.com)"
        placeholder="Enter target URL..."
        disabled={loading}
      />
      <button
        class="btn btn-primary grab-btn"
        onClick={onGrab}
        disabled={loading || !url}
      >
        {loading ? '⏳ Grabbing...' : '🔍 GRAB'}
      </button>
    </div>
  );
}