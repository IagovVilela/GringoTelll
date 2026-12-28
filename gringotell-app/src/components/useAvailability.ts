"use client";

import { useEffect, useState } from "react";
import type { CalendarDay } from "./DateTimePicker";

type Result = { key: string; days: CalendarDay[]; failed: boolean };

/** Open days for a query, or nothing while `query` is null. Tells a failed request from an empty schedule. */
export function useAvailability(query: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = query === null ? null : `${query}#${attempt}`;

  useEffect(() => {
    if (query === null || key === null) return;
    const controller = new AbortController();
    fetch(`/api/availability?${query}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Availability answered ${res.status}`);
        const data = await res.json();
        setResult({ key, days: data.days ?? [], failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, days: [], failed: true });
      });
    return () => controller.abort();
  }, [query, key]);

  const ready = result?.key === key ? result : null;
  return {
    days: ready?.days ?? [],
    failed: ready?.failed ?? false,
    loading: key !== null && !ready,
    retry: () => setAttempt((current) => current + 1),
  };
}
