"use client";

import { useFormStatus } from "react-dom";

/**
 * The submit button for every server-action form. While the action runs it is disabled and
 * shows a spinner, so a second click cannot send it again. `confirm` asks first, for actions
 * that cannot be undone.
 */
export function SubmitButton({ children, className, confirm, disabled }: { children: React.ReactNode; className?: string; confirm?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={pending || disabled}
      aria-busy={pending}
      onClick={confirm ? (event) => { if (!window.confirm(confirm)) event.preventDefault(); } : undefined}
    >
      {children}
    </button>
  );
}
