"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";
import { useLocale } from "@/components/LocaleProvider";
import { MilestoneMark, RouteMotif } from "@/components/route/RouteMotif";
import { ARRIVAL_TASKS } from "@/lib/arrival";
import { arrivalMilestones, isTaskBlocked, milestoneStateLabel, stepStates } from "@/lib/route";

type Task = {
  id: string;
  key: string;
  titlePt: string;
  titleEn: string;
  playbookSlug: string | null;
  packageSlug: string | null;
  serviceHint: string | null;
  completed: boolean;
};

type Plan = {
  guestToken: string;
  arrivalDate: string;
  stayReason: string;
  language: string;
  tasks: Task[];
};

const STORAGE_KEY = "gringotell_arrival_guest";

function bucketFor(key: string): "before" | "day1" | "week1" {
  if (key === "safety" || key === "sim") return "before";
  if (key === "cpf" || key === "health") return "day1";
  return "week1";
}

export default function ArrivalPage() {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [plan, setPlan] = useState<Plan | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [arrivalDate, setArrivalDate] = useState("");
  const [stayReason, setStayReason] = useState("");
  const [language, setLanguage] = useState(locale);
  const [taskError, setTaskError] = useState("");
  /** The stage of the last tick, so only the stage finished just now celebrates. */
  const [lastTicked, setLastTicked] = useState<string | null>(null);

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

  async function createPlan() {
    if (!arrivalDate || !stayReason || selected.length === 0) {
      setError(isPt ? "Preencha a data, o motivo e pelo menos um objetivo." : "Fill in the date, reason, and at least one goal.");
      return;
    }
    const res = await fetch("/api/arrival", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        arrivalDate,
        stayReason,
        language,
        tasks: selected,
        guestToken: localStorage.getItem(STORAGE_KEY),
      }),
    });
    const data = await res.json();
    if (data.plan) {
      localStorage.setItem(STORAGE_KEY, data.plan.guestToken);
      setPlan(data.plan);
      setError("");
    } else {
      setError(data.error ?? (isPt ? "Não foi possível criar a lista." : "Could not create the list."));
    }
  }

  async function toggle(task: Task) {
    setTaskError("");
    try {
      const res = await fetch(`/api/arrival/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed: !task.completed,
          guestToken: plan?.guestToken,
        }),
      });
      const data = await res.json();
      if (!data.task) throw new Error("Task was not saved");
      const saved = data.task as Task;
      // Two quick ticks answer in any order, so each one only changes its own task.
      setPlan(
        (current) =>
          current && { ...current, tasks: current.tasks.map((item) => (item.id === saved.id ? saved : item)) },
      );
      setLastTicked(saved.completed ? bucketFor(task.key) : null);
    } catch {
      setTaskError(
        isPt
          ? "A mudança não foi salva. Confira a conexão e marque de novo."
          : "The change was not saved. Check your connection and tick it again.",
      );
    }
  }

  const groups = useMemo(() => {
    if (!plan) return [];
    return [
      { id: "before", title: isPt ? "Antes de embarcar" : "Before you board", tasks: plan.tasks.filter((task) => bucketFor(task.key) === "before") },
      { id: "day1", title: isPt ? "Dia 1" : "Day 1", tasks: plan.tasks.filter((task) => bucketFor(task.key) === "day1") },
      { id: "week1", title: isPt ? "Semana 1" : "Week 1", tasks: plan.tasks.filter((task) => bucketFor(task.key) === "week1") },
    ];
  }, [plan, isPt]);

  const done = plan?.tasks.filter((task) => task.completed).length ?? 0;
  const milestones = plan ? arrivalMilestones(plan.tasks, locale) : [];

  return (
    <div className="gt-container max-w-3xl py-12">
      <h1 className="gt-h1">{isPt ? "Lista de chegada" : "Arrival checklist"}</h1>
      <p className="mt-2 text-[var(--muted)]">
        {isPt
          ? "Monte sua lista sem cadastro. Depois do login, ela fica salva na conta."
          : "Build your list without an account. After login, it is saved to your profile."}
      </p>

      {!plan && (
        <form
          className="mt-8 space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (step < 3) {
              if (step === 1 && !arrivalDate) {
                setError(isPt ? "Informe a data de chegada." : "Enter your arrival date.");
                return;
              }
              if (step === 2 && !stayReason) {
                setError(isPt ? "Escolha o motivo da estadia." : "Choose the reason for the stay.");
                return;
              }
              setError("");
              setStep((current) => current + 1);
              return;
            }
            void createPlan();
          }}
        >
          <RouteMotif
            locale={locale}
            label={isPt ? `Passo ${step} de 3` : `Step ${step} of 3`}
            milestones={(isPt ? ["Chegada", "Motivo", "Objetivos"] : ["Arrival", "Reason", "Goals"]).map(
              (label, index) => ({
                id: label,
                label,
                state: stepStates([step > 1, step > 2, false])[index],
              }),
            )}
          />
          {step === 1 && (
            <div>
              <label className="mb-1 block text-sm font-semibold" htmlFor="arrivalDate">
                {isPt ? "Quando você chega" : "When you arrive"}
              </label>
              <input
                id="arrivalDate"
                name="arrivalDate"
                type="date"
                required
                value={arrivalDate}
                onChange={(event) => setArrivalDate(event.target.value)}
                className="gt-input"
              />
              <p className="mt-1 text-xs text-[var(--muted)]">
                {isPt ? "Usamos a data para organizar os prazos da lista." : "We use the date to organize the list deadlines."}
              </p>
            </div>
          )}
          {step === 2 && (
            <fieldset>
              <legend className="mb-1 text-sm font-semibold">{isPt ? "Motivo da estadia" : "Reason for the stay"}</legend>
              {[
                ["study", isPt ? "Estudos" : "Study"],
                ["remote", isPt ? "Trabalho remoto" : "Remote work"],
                ["transfer", isPt ? "Transferência" : "Transfer"],
                ["family", isPt ? "Família" : "Family"],
              ].map(([value, label]) => (
                <label key={value} className="mt-2 flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="stayReason"
                    value={value}
                    checked={stayReason === value}
                    onChange={() => setStayReason(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {step === 3 && (
            <>
              <div>
                <label className="mb-1 block text-sm font-semibold" htmlFor="language">
                  {isPt ? "Idioma da lista" : "List language"}
                </label>
                <select
                  id="language"
                  name="language"
                  className="gt-select"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as "en" | "pt")}
                >
                  <option value="en">English</option>
                  <option value="pt">Português</option>
                </select>
              </div>
              <fieldset>
                <legend className="text-sm font-semibold">{isPt ? "Objetivos" : "Goals"}</legend>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {isPt ? "Nada vem marcado. Escolha só o que você precisa." : "Nothing is preselected. Choose only what you need."}
                </p>
                <div className="mt-2 space-y-2">
                  {ARRIVAL_TASKS.map((task) => (
                    <label key={task.key} className="flex min-h-11 items-center gap-2 text-sm">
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
              </fieldset>
            </>
          )}
          {error && (
            <p className="text-sm text-[var(--danger)]" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            {step > 1 && (
              <button type="button" className="gt-btn gt-btn-secondary" onClick={() => setStep((current) => current - 1)}>
                {isPt ? "Voltar" : "Back"}
              </button>
            )}
            <button className="gt-btn gt-btn-primary" type="submit">
              {step < 3 ? (isPt ? "Continuar" : "Continue") : isPt ? "Gerar lista" : "Create list"}
            </button>
          </div>
        </form>
      )}

      {plan && (
        <div className="mt-8">
          {milestones.length > 1 && (
            <RouteMotif
              className="mb-6"
              locale={locale}
              label={isPt ? "Sua rota dos 30 dias" : "Your 30-day route"}
              milestones={milestones}
            />
          )}
          <p className="text-sm" role="status">
            {done} {isPt ? "de" : "of"} {plan.tasks.length} {isPt ? "feitos" : "done"}
            {" · "}
            {isPt ? "Chegada em " : "Arriving "}
            {/* Stored as midnight UTC, so reading it in Rio time would show the day before. */}
            {new Date(plan.arrivalDate).toLocaleDateString(isPt ? "pt-BR" : "en-US", { timeZone: "UTC" })}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="gt-btn gt-btn-secondary"
              onClick={() => {
                setPlan(null);
                setStep(1);
              }}
            >
              {isPt ? "Editar respostas" : "Edit answers"}
            </button>
            <button type="button" className="gt-btn gt-btn-secondary" onClick={() => window.print()}>
              {isPt ? "Imprimir" : "Print"}
            </button>
            <Link href="/login?next=/arrival" className="gt-btn gt-btn-secondary">
              {isPt ? "Salvar na conta" : "Save to account"}
            </Link>
          </div>
          {taskError && (
            <p className="mt-4 text-sm text-[var(--danger)]" role="alert">
              {taskError}
            </p>
          )}
          {groups.map((group) => {
            if (group.tasks.length === 0) return null;
            const groupDone = group.tasks.every((task) => task.completed);
            return (
              <section key={group.id} className="mt-10">
                <h2 className="gt-h2 flex items-center gap-3">
                  {groupDone && (
                    <LogoGringoTell size={30} state={lastTicked === group.id ? "success" : "static"} />
                  )}
                  {group.title}
                  {groupDone && (
                    <span className="text-base font-semibold text-[var(--success)]">
                      {isPt ? "Etapa concluída" : "Stage done"}
                    </span>
                  )}
                </h2>
                <ul className="gt-stops mt-4">
                  {group.tasks.map((task) => {
                    const blocked = isTaskBlocked(task, plan.tasks);
                    const state = task.completed ? "done" : blocked ? "blocked" : "pending";
                    const name = isPt ? task.titlePt : task.titleEn;
                    return (
                      <li key={task.id} className={`is-${state}`}>
                        <MilestoneMark state={state} />
                        <div className="min-w-0 border-b border-[var(--line)] pb-4">
                          <label className="gt-stop-check">
                            <input type="checkbox" checked={task.completed} onChange={() => void toggle(task)} />
                            <span className="flex-1">{name}</span>
                            <span className="text-sm font-normal text-[var(--muted)]">
                              {state === "pending"
                                ? isPt
                                  ? "A fazer"
                                  : "To do"
                                : milestoneStateLabel(state, locale)}
                            </span>
                          </label>
                          {blocked && (
                            <p className="text-sm text-[var(--warning)]">
                              {isPt
                                ? "Depende do CPF: o banco pede o número para abrir a conta."
                                : "Depends on the CPF: the bank asks for the number to open the account."}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-x-6 text-sm">
                            {task.playbookSlug && (
                              <Link href={`/playbooks/${task.playbookSlug}`} className="gt-link">
                                {isPt ? "Ler o guia" : "Read the guide"}
                                <span className="sr-only">: {name}</span>
                              </Link>
                            )}
                            {task.serviceHint && (
                              <Link href={`/services?q=${encodeURIComponent(task.serviceHint)}`} className="gt-link">
                                {isPt ? "Ver serviço" : "See the service"}
                                <span className="sr-only">: {name}</span>
                              </Link>
                            )}
                            {task.packageSlug && (
                              <Link href={`/packages/${task.packageSlug}`} className="gt-link">
                                {isPt ? "Ver pacote" : "See the package"}
                                <span className="sr-only">: {name}</span>
                              </Link>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
