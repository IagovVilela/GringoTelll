"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Wraps a page and draws the route down its edge as the visitor scrolls. */
export function PageRoute({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const root = ref.current;
      if (!root) return;
      const box = root.getBoundingClientRect();
      const progress = (window.innerHeight * 0.6 - box.top) / box.height;
      root.style.setProperty("--route-progress", String(Math.min(1, Math.max(0, progress))));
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
  }, []);

  return (
    <div ref={ref} className="gt-page-route">
      <span className="gt-spine" aria-hidden="true" />
      {children}
    </div>
  );
}
