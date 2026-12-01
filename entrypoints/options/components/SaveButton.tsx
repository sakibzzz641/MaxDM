import { h } from 'preact';

interface SaveButtonProps {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export function SaveButton({ onClick, disabled = false, loading = false }: SaveButtonProps) {
  return (
    <button
      class="btn btn-primary save-btn"
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? 'Saving...' : 'Save Settings'}
    </button>
  );
}