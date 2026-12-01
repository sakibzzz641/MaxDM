import { h } from 'preact';

interface ToastProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}

export function Toast({ message, type, onClose }: ToastProps) {
  return (
    <div
      class={`toast toast-${type}`}
      role="alert"
      aria-live="polite"
    >
      <span>{message}</span>
      <button class="toast-close" onClick={onClose} aria-label="Dismiss">✕</button>
    </div>
  );
}