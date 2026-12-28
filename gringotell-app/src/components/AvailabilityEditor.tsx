"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";

type Rule = { weekday: number; startMinute: number; endMinute: number };

const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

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
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold">{isPt ? "Agenda semanal" : "Weekly availability"}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {isPt ? "Horários em America/Sao_Paulo." : "Times are in America/Sao_Paulo."}
      </p>
      <div className="mt-4 space-y-2">
        {(isPt ? WEEKDAYS_PT : WEEKDAYS_EN).map((label, weekday) => {
          const rule = rules.find((item) => item.weekday === weekday);
          return (
            <label key={label} className="flex items-center gap-3 text-sm">
              <input type="checkbox" checked={Boolean(rule)} onChange={() => toggle(weekday)} />
              <span className="w-10">{label}</span>
              {rule && (
                <>
                  <input
                    type="time"
                    value={`${String(Math.floor(rule.startMinute / 60)).padStart(2, "0")}:${String(rule.startMinute % 60).padStart(2, "0")}`}
                    onChange={(event) => {
                      const [h, m] = event.target.value.split(":").map(Number);
                      setRules((current) =>
                        current.map((item) =>
                          item.weekday === weekday
                            ? { ...item, startMinute: h * 60 + m }
                            : item,
                        ),
                      );
                    }}
                  />
                  <input
                    type="time"
                    value={`${String(Math.floor(rule.endMinute / 60)).padStart(2, "0")}:${String(rule.endMinute % 60).padStart(2, "0")}`}
                    onChange={(event) => {
                      const [h, m] = event.target.value.split(":").map(Number);
                      setRules((current) =>
                        current.map((item) =>
                          item.weekday === weekday ? { ...item, endMinute: h * 60 + m } : item,
                        ),
                      );
                    }}
                  />
                </>
              )}
            </label>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white"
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
        <button
          type="button"
          className="rounded-lg border px-4 py-2 text-sm"
          onClick={async () => {
            const startsAt = prompt(isPt ? "Início do bloqueio (ISO)" : "Block start (ISO)");
            const endsAt = prompt(isPt ? "Fim do bloqueio (ISO)" : "Block end (ISO)");
            if (!startsAt || !endsAt) return;
            await fetch("/api/availability", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ startsAt, endsAt, reason: "Blocked" }),
            });
            setMessage(isPt ? "Bloqueio salvo." : "Block saved.");
          }}
        >
          {isPt ? "Adicionar bloqueio" : "Add block"}
        </button>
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
                className="text-red-600 underline"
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
      {message && <p className="mt-3 text-sm text-emerald-700">{message}</p>}
    </section>
  );
}
