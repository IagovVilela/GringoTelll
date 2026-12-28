"use client";

import { useEffect, useState } from "react";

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
    return <p className="text-sm text-[var(--muted)]">…</p>;
  }

  if (mode === "error") {
    return (
      <p className="max-w-md text-center text-sm text-[var(--muted)]">{unavailableLabel}</p>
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
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] px-4 py-3">
          <h3 id="media-preview-title" className="text-lg font-semibold text-[var(--ink)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm text-[var(--ink)] hover:bg-[var(--background)]"
          >
            {closeLabel}
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[var(--ink)] p-4">
          {kind === "video" &&
            (videoError ? (
              <p className="max-w-md text-center text-sm text-[var(--muted)]">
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
