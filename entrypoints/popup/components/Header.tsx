import { h } from 'preact';

interface HeaderProps {
  theme: 'system' | 'light' | 'dark';
  onThemeToggle: () => void;
  onRescan?: () => void;
}

export function Header({ theme, onThemeToggle, onRescan }: HeaderProps) {
  return (
    <header class="header">
      <div class="header-left">
        <h1 class="logo">MaxDM</h1>
      </div>
      <div class="header-right">
        {onRescan && (
          <button
            class="btn btn-icon rescan-btn"
            onClick={onRescan}
            aria-label="Re-scan page for resources"
            title="Re-scan page (⌘R)"
          >
            ↻
          </button>
        )}
        <button
          class="btn btn-icon theme-toggle"
          onClick={onThemeToggle}
          aria-label={`Toggle theme (current: ${theme})`}
          title={`Theme: ${theme}`}
        >
          {theme === 'dark' ? '☀️' : theme === 'light' ? '🌙' : '💻'}
        </button>
      </div>
    </header>
  );
}