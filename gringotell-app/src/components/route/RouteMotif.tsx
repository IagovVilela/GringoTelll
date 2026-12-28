import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { milestoneStateLabel, type MilestoneState } from "@/lib/route";

export type Milestone = {
  id: string;
  label: string;
  state: MilestoneState;
  /** Short fact under the label, such as the chosen day. */
  detail?: ReactNode;
};

/** The shape changes with the state, so it never depends on color alone. */
export function MilestoneMark({ state }: { state: MilestoneState }) {
  return (
    <span className={`gt-mark is-${state}`} aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {state === "done" && <path className="gt-mark-check" pathLength="1" d="M3.5 8.5l3 3 6-7" />}
        {state === "blocked" && <path d="M5 8h6" />}
      </svg>
    </span>
  );
}

/** The route that leaves the balloon: where the visitor is and what is left. */
export function RouteMotif({
  milestones,
  locale,
  label,
  orientation = "horizontal",
  className = "",
}: {
  milestones: Milestone[];
  locale: Locale;
  label: string;
  orientation?: "horizontal" | "vertical";
  className?: string;
}) {
  return (
    <ol className={`gt-route is-${orientation} ${className}`} aria-label={label}>
      {milestones.map((milestone) => (
        <li
          key={milestone.id}
          className={`is-${milestone.state}`}
          aria-current={milestone.state === "current" ? "step" : undefined}
        >
          <MilestoneMark state={milestone.state} />
          <span className="gt-route-name">{milestone.label}</span>
          <span className="gt-route-state">
            {milestone.detail ?? milestoneStateLabel(milestone.state, locale)}
          </span>
          {milestone.detail && (
            <span className="sr-only">{milestoneStateLabel(milestone.state, locale)}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
