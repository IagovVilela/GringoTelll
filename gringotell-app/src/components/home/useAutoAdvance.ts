"use client";

import { useEffect, useRef, useState } from "react";
import { REDUCED_MOTION, useMediaQuery } from "@/components/useMediaQuery";

/**
 * Steps through `count` items while the element is on screen.
 * Picking an item stops it for good; reduced motion means it only runs if the visitor presses play.
 */
export function useAutoAdvance(count: number, intervalMs: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<"play" | "pause" | null>(null);
  const [visible, setVisible] = useState(false);
  const reducedMotion = useMediaQuery(REDUCED_MOTION, true);
  const playing = count > 1 && (choice === null ? !reducedMotion : choice === "play");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), {
      threshold: 0.35,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, visible, count, intervalMs]);

  return {
    ref,
    index,
    playing,
    select(next: number) {
      setIndex(next);
      setChoice("pause");
    },
    toggle() {
      setChoice(playing ? "pause" : "play");
    },
  };
}
