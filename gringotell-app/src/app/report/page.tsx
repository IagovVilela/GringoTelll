"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";

export default function ReportPage() {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [message, setMessage] = useState("");

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-bold">{isPt ? "Denunciar" : "Report"}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {isPt
          ? "Não envie passaporte ou documento sensível neste formulário."
          : "Do not send passport or sensitive ID documents in this form."}
      </p>
      <form
        className="mt-6 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const res = await fetch("/api/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reason: form.get("reason"),
              description: form.get("description"),
              specialistId: form.get("specialistId") || undefined,
              bookingId: form.get("bookingId") || undefined,
            }),
          });
          setMessage(res.ok ? (isPt ? "Denúncia enviada." : "Report sent.") : isPt ? "Faça login para denunciar." : "Log in to report.");
        }}
      >
        <input name="reason" required placeholder={isPt ? "Motivo" : "Reason"} className="w-full rounded-lg border px-3 py-2" />
        <textarea name="description" required className="w-full rounded-lg border px-3 py-2" />
        <input name="specialistId" placeholder="Specialist ID" className="w-full rounded-lg border px-3 py-2" />
        <input name="bookingId" placeholder={isPt ? "ID da reserva ou do pacote" : "Booking or package ID"} className="w-full rounded-lg border px-3 py-2" />
        <button className="rounded-lg bg-[var(--brand)] px-4 py-2 text-white">{isPt ? "Enviar" : "Send"}</button>
      </form>
      {message && <p className="mt-3 text-sm">{message}</p>}
    </div>
  );
}
