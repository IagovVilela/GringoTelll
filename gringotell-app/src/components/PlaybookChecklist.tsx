"use client";

import { useEffect, useState } from "react";
import { MilestoneMark } from "@/components/route/RouteMotif";
import { milestoneStateLabel, stepStates } from "@/lib/route";

export function PlaybookChecklist({
  slug,
  steps,
  locale,
}: {
  slug: string;
  steps: string[];
  locale: "en" | "pt";
}) {
  const storageKey = `gringotell_playbook_${slug}`;
  const [checked, setChecked] = useState<boolean[]>(() => steps.map(() => false));
  const isPt = locale === "pt";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as boolean[];
      // eslint-disable-next-line react-hooks/set-state-in-effect -- saved progress only exists in the browser
      if (Array.isArray(parsed) && parsed.length === steps.length) setChecked(parsed);
    } catch {
      /* keep empty */
    }
  }, [storageKey, steps.length]);

  function toggle(index: number) {
    const next = checked.map((value, i) => (i === index ? !value : value));
    setChecked(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* private mode: progress lasts until the page closes */
    }
  }

  const done = checked.filter(Boolean).length;
  const states = stepStates(checked);

  return (
    <section className="gt-card mt-10" aria-labelledby="checklist">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="checklist" className="gt-h2">
          {isPt ? "Passo a passo" : "Step by step"}
        </h2>
        <p className="text-sm text-[var(--muted)]" role="status">
          {done} {isPt ? "de" : "of"} {steps.length} {isPt ? "feitos" : "done"}
        </p>
      </div>
      <ol className="gt-stops mt-5">
        {steps.map((step, index) => (
          <li key={`${step}-${index}`} className={`is-${states[index]}`}>
            <MilestoneMark state={states[index]} />
            <label className="gt-stop-check">
              <input type="checkbox" checked={checked[index] ?? false} onChange={() => toggle(index)} />
              <span className="flex-1">{step}</span>
              <span className="text-sm font-normal text-[var(--muted)]">
                {milestoneStateLabel(states[index], locale)}
              </span>
            </label>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {isPt ? "O progresso fica salvo neste aparelho." : "Your progress is saved on this device."}
      </p>
    </section>
  );
}
