"use client";

import { ReactNode, useEffect, useState } from "react";

export type MediaKind = "video" | "image" | "pdf" | "document";

export type MediaHint = "video" | "document";

export function mediaKindFromUrl(url: string): MediaKind | "unknown" {
  const path = url.split("?")[0]?.toLowerCase() ?? "";
  const ext = path.split(".").pop();
  if (ext === "mp4" || ext === "webm") return "video";
  if (ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "gif" || ext === "webp" || ext === "svg")
    return "image";
  if (ext === "pdf") return "pdf";
  if (path.includes("/video-") || path.includes("video-")) return "video";
  if (path.includes("/id-") || path.includes("id-")) return "document";
  return "unknown";
}

function resolveMediaKind(
  url: string,
  hint?: MediaHint,
): "video" | "image" | "pdf" | "document" {
  const fromUrl = mediaKindFromUrl(url);
  if (fromUrl === "video") return "video";
  if (fromUrl === "image") return "image";
  if (fromUrl === "pdf") return "pdf";
  if (fromUrl === "document" || hint === "document") return "document";
  if (hint === "video") return "video";
  return "document";
}

function pathLooksPdf(url: string): boolean {
  return url.split("?")[0]?.toLowerCase().endsWith(".pdf") ?? false;
}

function DocumentPreview({
  url,
  title,
  unavailableLabel,
}: {
  url: string;
  title: string;
  unavailableLabel: string;
}) {
  const [mode, setMode] = useState<"loading" | "image" | "pdf" | "error">("loading");

  useEffect(() => {
    let cancelled = false;

    async function probe() {
      try {
        const res = await fetch(url, { method: "HEAD" });
        if (cancelled) return;

        if (!res.ok) {
          setMode("error");
          return;
        }

        const contentType = res.headers.get("content-type") ?? "";
        if (contentType.includes("html")) {
          setMode("error");
          return;
        }
        if (contentType.includes("pdf")) {
          setMode("pdf");
          return;
        }
        if (contentType.includes("image") || contentType.includes("svg")) {
          setMode("image");
          return;
        }

        setMode(pathLooksPdf(url) ? "pdf" : "image");
      } catch {
        if (!cancelled) {
          setMode(pathLooksPdf(url) ? "pdf" : "image");
        }
      }
    }

    void probe();
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (mode === "loading") {
    return <p className="text-sm text-slate-400">…</p>;
  }

  if (mode === "error") {
    return (
      <p className="max-w-md text-center text-sm text-slate-300">{unavailableLabel}</p>
    );
  }

  if (mode === "pdf") {
    return (
      <iframe
        src={url}
        title={title}
        className="h-[70vh] w-full rounded-lg bg-white"
      />
    );
  }

  return (
    <img
      src={url}
      alt={title}
      onError={() => setMode("error")}
      className="max-h-[70vh] max-w-full rounded-lg object-contain"
    />
  );
}

export function MediaPreviewModal({
  open,
  url,
  title,
  closeLabel,
  unavailableLabel,
  hint,
  onClose,
}: {
  open: boolean;
  url: string;
  title: string;
  closeLabel: string;
  unavailableLabel: string;
  hint?: MediaHint;
  onClose: () => void;
}) {
  const [videoError, setVideoError] = useState(false);
  const [seenPreview, setSeenPreview] = useState(`${open}:${url}`);
  if (`${open}:${url}` !== seenPreview) {
    setSeenPreview(`${open}:${url}`);
    setVideoError(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const kind = resolveMediaKind(url, hint);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-preview-title"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 id="media-preview-title" className="text-lg font-semibold text-slate-900">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            {closeLabel}
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-950 p-4">
          {kind === "video" &&
            (videoError ? (
              <p className="max-w-md text-center text-sm text-slate-300">
                {unavailableLabel}
              </p>
            ) : (
              <video
                key={url}
                src={url}
                controls
                autoPlay
                onError={() => setVideoError(true)}
                className="max-h-[70vh] w-full rounded-lg"
              />
            ))}
          {kind === "image" && (
            <img
              src={url}
              alt={title}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="max-h-[70vh] max-w-full rounded-lg object-contain"
            />
          )}
          {kind === "document" && (
            <DocumentPreview
              url={url}
              title={title}
              unavailableLabel={unavailableLabel}
            />
          )}
          {kind === "pdf" && (
            <iframe
              src={url}
              title={title}
              className="h-[70vh] w-full rounded-lg bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: "default" | "success" | "warning";
}) {
  const styles = {
    default: "bg-slate-100 text-slate-700",
    success: "bg-emerald-100 text-emerald-800",
    warning: "bg-amber-100 text-amber-800",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  confirmVariant = "primary",
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmVariant?: "primary" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const confirmStyles =
    confirmVariant === "danger"
      ? "bg-red-600 text-white hover:bg-red-700"
      : "bg-emerald-600 text-white hover:bg-emerald-700";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onCancel}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <h3 id="confirm-dialog-title" className="text-lg font-semibold text-slate-900">
          {title}
        </h3>
        {description && (
          <p className="mt-2 text-sm text-slate-600">{description}</p>
        )}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${confirmStyles}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
