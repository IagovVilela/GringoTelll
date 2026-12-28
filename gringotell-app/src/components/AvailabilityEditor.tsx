"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";

type Rule = { weekday: number; startMinute: number; endMinute: number };

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_PT = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function toTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function AvailabilityEditor() {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [rules, setRules] = useState<Rule[]>(
    [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1080 })),
  );
  const [message, setMessage] = useState("");
  const [blocks, setBlocks] = useState<{ id: string; startsAt: string; endsAt: string }[]>([]);

  useEffect(() => {
    fetch("/api/availability")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.rules) && data.rules.length > 0) {
          setRules(
            data.rules.map((rule: Rule) => ({
              weekday: rule.weekday,
              startMinute: rule.startMinute,
              endMinute: rule.endMinute,
            })),
          );
        }
        if (Array.isArray(data.blocks)) setBlocks(data.blocks);
      })
      .catch(() => {});
  }, []);

  function toggle(weekday: number) {
    setRules((current) =>
      current.some((rule) => rule.weekday === weekday)
        ? current.filter((rule) => rule.weekday !== weekday)
        : [...current, { weekday, startMinute: 540, endMinute: 1080 }],
    );
  }

  return (
    <section className="gt-card mt-8">
      <h2 className="gt-h3">{isPt ? "Agenda semanal" : "Weekly availability"}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {isPt
          ? "Ligue ou desligue cada dia e defina o intervalo. Horários em America/Sao_Paulo. O cliente vê só os horários abertos."
          : "Turn each day on or off and set the hours. Times are in America/Sao_Paulo. Clients only see open hours."}
      </p>
      <div className="mt-4">
        {(isPt ? WEEKDAYS_PT : WEEKDAYS_EN).map((label, weekday) => {
          const rule = rules.find((item) => item.weekday === weekday);
          return (
            <div key={label} className="gt-week-row">
              <p className="font-semibold">{label}</p>
              <button
                type="button"
                className={`gt-btn ${rule ? "gt-btn-primary" : "gt-btn-secondary"}`}
                aria-pressed={Boolean(rule)}
                onClick={() => toggle(weekday)}
              >
                {rule ? (isPt ? "Aberto" : "Open") : isPt ? "Fechado" : "Closed"}
              </button>
              {rule ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block text-sm">
                    {isPt ? "Início" : "Start"}
                    <input
                      type="time"
                      className="gt-input mt-1"
                      value={toTime(rule.startMinute)}
                      onChange={(event) => {
                        const [h, m] = event.target.value.split(":").map(Number);
                        setRules((current) =>
                          current.map((item) =>
                            item.weekday === weekday ? { ...item, startMinute: h * 60 + m } : item,
                          ),
                        );
                      }}
                    />
                  </label>
                  <label className="block text-sm">
                    {isPt ? "Fim" : "End"}
                    <input
                      type="time"
                      className="gt-input mt-1"
                      value={toTime(rule.endMinute)}
                      onChange={(event) => {
                        const [h, m] = event.target.value.split(":").map(Number);
                        setRules((current) =>
                          current.map((item) =>
                            item.weekday === weekday ? { ...item, endMinute: h * 60 + m } : item,
                          ),
                        );
                      }}
                    />
                  </label>
                </div>
              ) : (
                <p className="text-sm text-[var(--muted)]">{isPt ? "Indisponível" : "Unavailable"}</p>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4">
        <p className="text-sm font-semibold">{isPt ? "Prévia do cliente" : "Client preview"}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {rules
            .slice()
            .sort((a, b) => a.weekday - b.weekday)
            .map((rule) => `${(isPt ? WEEKDAYS_PT : WEEKDAYS_EN)[rule.weekday]} ${toTime(rule.startMinute)}–${toTime(rule.endMinute)}`)
            .join(" · ") || (isPt ? "Nenhum dia aberto" : "No open day")}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          className="gt-btn gt-btn-primary"
          onClick={async () => {
            await fetch("/api/availability", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rules }),
            });
            setMessage(isPt ? "Agenda salva." : "Availability saved.");
          }}
        >
          {isPt ? "Salvar agenda" : "Save availability"}
        </button>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const date = String(form.get("blockDate") ?? "");
            const start = String(form.get("blockStart") ?? "");
            const end = String(form.get("blockEnd") ?? "");
            if (!date || !start || !end) return;
            await fetch("/api/availability", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                startsAt: `${date}T${start}:00-03:00`,
                endsAt: `${date}T${end}:00-03:00`,
                reason: "Blocked",
              }),
            });
            setMessage(isPt ? "Bloqueio salvo." : "Block saved.");
          }}
        >
          <label className="text-sm">
            {isPt ? "Data" : "Date"}
            <input name="blockDate" type="date" required className="gt-input mt-1" />
          </label>
          <label className="text-sm">
            {isPt ? "Início" : "Start"}
            <input name="blockStart" type="time" required className="gt-input mt-1" />
          </label>
          <label className="text-sm">
            {isPt ? "Fim" : "End"}
            <input name="blockEnd" type="time" required className="gt-input mt-1" />
          </label>
          <button type="submit" className="gt-btn gt-btn-secondary">
            {isPt ? "Bloquear horário" : "Block time"}
          </button>
        </form>
      </div>
      {blocks.length > 0 && (
        <ul className="mt-4 space-y-2 text-sm">
          {blocks.map((block) => (
            <li key={block.id} className="flex items-center justify-between gap-3">
              <span>
                {new Date(block.startsAt).toLocaleString(isPt ? "pt-BR" : "en-US", {
                  timeZone: "America/Sao_Paulo",
                })}
                {" → "}
                {new Date(block.endsAt).toLocaleString(isPt ? "pt-BR" : "en-US", {
                  timeZone: "America/Sao_Paulo",
                })}
              </span>
              <button
                type="button"
                className="text-[var(--danger)] underline"
                onClick={async () => {
                  await fetch(`/api/availability?blockId=${block.id}`, { method: "DELETE" });
                  setBlocks((current) => current.filter((item) => item.id !== block.id));
                  setMessage(isPt ? "Bloqueio removido." : "Block removed.");
                }}
              >
                {isPt ? "Remover" : "Remove"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && <p className="mt-3 text-sm text-[var(--brand-dark)]">{message}</p>}
    </section>
  );
}
