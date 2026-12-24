"use client";

/** A submit button that asks first, for actions that cannot be undone. */
export function ConfirmButton({ message, children, className = "secondary" }: { message: string; children: React.ReactNode; className?: string }) {
  return (
    <button
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
