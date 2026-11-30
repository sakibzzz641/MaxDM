import { h } from 'preact';

interface HeaderProps {
  theme: 'system' | 'light' | 'dark';
  onThemeToggle: () => void;
}

export function Header({ theme, onThemeToggle }: HeaderProps) {
  return (
    <header class="header">
      <div class="header-left">
        <h1 class="logo">MaxDM</h1>
      </div>
      <div class="header-right">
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