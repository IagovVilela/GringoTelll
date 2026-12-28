import type { ReactNode } from "react";

/** List item marked as included (check) or left out (cross). The shape carries the meaning, not the color. */
export function CheckItem({ children, out = false }: { children: ReactNode; out?: boolean }) {
  return (
    <li className="flex gap-3">
      <svg
        aria-hidden="true"
        className={`gt-check ${out ? "is-out" : ""}`}
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {out ? <path d="M5 5l8 8M13 5l-8 8" /> : <path d="M3.5 9.5l3.6 3.6 7.4-8" />}
      </svg>
      <span>{children}</span>
    </li>
  );
}
