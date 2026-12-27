"use client";

import { useEffect } from "react";

export function PlaybookViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "playbook_view", entityId: slug, path: `/playbooks/${slug}` }),
    }).catch(() => {});
  }, [slug]);
  return null;
}
