import { h } from 'preact';
import { useState } from 'preact/hooks';

interface ResetButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export function ResetButton({ onClick, disabled = false }: ResetButtonProps) {
  const [confirming, setConfirming] = useState(false);

  const handleClick = () => {
    if (confirming) {
      onClick();
      setConfirming(false);
    } else {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 3000);
    }
  };

  return (
    <button
      class={`btn btn-secondary reset-btn ${confirming ? 'confirming' : ''}`}
      onClick={handleClick}
      disabled={disabled}
    >
      {confirming ? 'Click again to confirm reset' : 'Reset to Defaults'}
    </button>
  );
}