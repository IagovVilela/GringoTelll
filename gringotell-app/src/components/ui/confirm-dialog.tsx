"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

type ConfirmDialogProps = {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmVariant?: "primary" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
};

export function ConfirmDialog({ open, ...props }: ConfirmDialogProps & { open: boolean }) {
  return open ? <OpenDialog {...props} /> : null;
}

/** Native modal dialog: it traps focus, and closing returns focus to the trigger. */
function OpenDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  confirmVariant = "primary",
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-[var(--ink)] shadow-xl backdrop:bg-[rgba(10,47,61,0.55)]"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <h3 id={titleId} className="text-lg font-semibold">
        {title}
      </h3>
      {description && <p className="mt-2 text-[var(--muted)]">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className="gt-btn gt-btn-secondary">
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`gt-btn ${confirmVariant === "danger" ? "gt-btn-danger" : "gt-btn-primary"}`}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
