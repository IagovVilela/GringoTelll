"use client";

import { useEffect, useRef } from "react";

/** A line that fills as the visitor reads the element with this id. Follows the scroll, never moves alone. */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const box = document.getElementById(targetId)?.getBoundingClientRect();
      if (!box) return;
      const progress = (window.innerHeight * 0.8 - box.top) / box.height;
      ref.current?.style.setProperty("--reading-progress", String(Math.min(1, Math.max(0, progress))));
    }
    function schedule() {
      frame ||= requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [targetId]);

  return <div ref={ref} className="gt-reading" aria-hidden="true" />;
}
