"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/LocaleProvider";
import { ARRIVAL_TASKS } from "@/lib/arrival";

type Task = {
  id: string;
  key: string;
  titlePt: string;
  titleEn: string;
  playbookSlug: string | null;
  packageSlug: string | null;
  completed: boolean;
};

type Plan = {
  guestToken: string;
  tasks: Task[];
};

const STORAGE_KEY = "gringotell_arrival_guest";

export default function ArrivalPage() {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [plan, setPlan] = useState<Plan | null>(null);
  const [selected, setSelected] = useState<string[]>(ARRIVAL_TASKS.map((task) => task.key));

  useEffect(() => {
    async function loadPlan() {
      const guestToken = localStorage.getItem(STORAGE_KEY);
      if (guestToken) {
        const claimRes = await fetch("/api/arrival", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "claim", guestToken }),
        });
        if (claimRes.ok) {
          const claimData = await claimRes.json();
          if (claimData.plan) {
            setPlan(claimData.plan);
            return;
          }
        }
      }
      const query = guestToken ? `?guestToken=${guestToken}` : "";
      const res = await fetch(`/api/arrival${query}`);
      const data = await res.json();
      if (data.plan) setPlan(data.plan);
    }

    void loadPlan().catch(() => {});
  }, []);

  async function createPlan(form: FormData) {
    const res = await fetch("/api/arrival", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        arrivalDate: form.get("arrivalDate"),
        stayReason: form.get("stayReason"),
        language: form.get("language"),
        tasks: selected,
        guestToken: localStorage.getItem(STORAGE_KEY),
      }),
    });
    const data = await res.json();
    if (data.plan) {
      localStorage.setItem(STORAGE_KEY, data.plan.guestToken);
      setPlan(data.plan);
    }
  }

  async function toggle(task: Task) {
    const res = await fetch(`/api/arrival/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        completed: !task.completed,
        guestToken: plan?.guestToken,
      }),
    });
    const data = await res.json();
    if (data.task && plan) {
      setPlan({
        ...plan,
        tasks: plan.tasks.map((item) => (item.id === task.id ? data.task : item)),
      });
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">{isPt ? "Lista de chegada" : "Arrival checklist"}</h1>
      <p className="mt-2 text-slate-600">
        {isPt
          ? "Monte sua lista sem cadastro. Depois do login, ela fica salva na conta."
          : "Build your list without an account. After login, it is saved to your profile."}
      </p>

      {!plan && (
        <form
          className="mt-8 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void createPlan(new FormData(event.currentTarget));
          }}
        >
          <input name="arrivalDate" type="date" required className="w-full rounded-lg border px-3 py-2" />
          <select name="stayReason" className="w-full rounded-lg border px-3 py-2">
            <option value="study">{isPt ? "Estudos" : "Study"}</option>
            <option value="remote">{isPt ? "Trabalho remoto" : "Remote work"}</option>
            <option value="transfer">{isPt ? "Transferência" : "Transfer"}</option>
            <option value="family">{isPt ? "Família" : "Family"}</option>
          </select>
          <select name="language" className="w-full rounded-lg border px-3 py-2">
            <option value="en">English</option>
            <option value="pt">Português</option>
          </select>
          <div className="space-y-2">
            {ARRIVAL_TASKS.map((task) => (
              <label key={task.key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selected.includes(task.key)}
                  onChange={(event) => {
                    setSelected((current) =>
                      event.target.checked
                        ? [...current, task.key]
                        : current.filter((key) => key !== task.key),
                    );
                  }}
                />
                {isPt ? task.titlePt : task.titleEn}
              </label>
            ))}
          </div>
          <button className="rounded-lg bg-emerald-600 px-4 py-2 text-white">
            {isPt ? "Gerar lista" : "Create list"}
          </button>
        </form>
      )}

      {plan && (
        <ul className="mt-8 space-y-3">
          {plan.tasks.map((task) => (
            <li key={task.id} className="rounded-lg border p-4">
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={task.completed} onChange={() => void toggle(task)} />
                {isPt ? task.titlePt : task.titleEn}
              </label>
              <div className="mt-2 flex gap-4 text-sm">
                {task.playbookSlug && (
                  <Link href={`/playbooks/${task.playbookSlug}`} className="text-emerald-700">
                    {isPt ? "Guia" : "Guide"}
                  </Link>
                )}
                {task.packageSlug && (
                  <Link href={`/packages/${task.packageSlug}`} className="text-emerald-700">
                    {isPt ? "Pacote" : "Package"}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
