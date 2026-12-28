"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LogoGringoTell } from "@/components/brand/LogoGringoTell";
import { useLocale } from "@/components/LocaleProvider";
import { LoadingRoute, RouteDots } from "@/components/route/LoadingRoute";

type Message = {
  id: string;
  body: string;
  senderId: string;
  createdAt: string;
};

export function BookingChat({
  bookingId,
  currentUserId,
}: {
  bookingId: string;
  currentUserId: string;
}) {
  const { locale, strings } = useLocale();
  const s = strings.chat;
  const isPt = locale === "pt";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sendError, setSendError] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages.at(-1)?.id;

  const loadMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`);
      if (!res.ok) throw new Error(`Messages answered ${res.status}`);
      const data = await res.json();
      setMessages(data.messages);
      setLoaded(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      void loadMessages();
    });
    const interval = setInterval(() => void loadMessages(), 5000);
    return () => clearInterval(interval);
  }, [loadMessages, open]);

  // Only the message box scrolls, and only when there is something new. The page stays where it is.
  useEffect(() => {
    const list = listRef.current;
    if (open && list) list.scrollTop = list.scrollHeight;
  }, [lastMessageId, open]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    setSendError(false);

    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) throw new Error(`Sending answered ${res.status}`);
      setBody("");
      await loadMessages();
    } catch {
      setSendError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4 rounded-lg border border-[var(--line)] bg-[var(--background)]">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between px-4 py-2 text-sm font-medium"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="flex items-center gap-2.5">
          <LogoGringoTell size={26} />
          {s.title}
        </span>
        <span>{open ? (isPt ? "Recolher" : "Collapse") : isPt ? "Abrir" : "Open"}</span>
      </button>
      {open && (
        <>
          <p className="border-t border-[var(--line)] px-4 py-2 text-xs text-[var(--muted)]">
            {isPt
              ? "Canal oficial da reserva. Não envie documentos completos nem dados de pagamento aqui."
              : "The booking's official channel. Do not send full documents or payment details here."}
          </p>
          <div ref={listRef} className="max-h-72 space-y-2 overflow-y-auto p-4">
            {!loaded && !failed && (
              <LoadingRoute
                compact
                label={isPt ? "Carregando mensagens" : "Loading messages"}
                onRetry={() => void loadMessages()}
              />
            )}
            {failed && (
              <div className="text-center text-sm" role="alert">
                <p>
                  {isPt
                    ? "As mensagens não carregaram. Tentamos de novo a cada 5 segundos."
                    : "The messages did not load. We try again every 5 seconds."}
                </p>
                <button type="button" className="gt-btn gt-btn-secondary mt-2" onClick={() => void loadMessages()}>
                  {isPt ? "Tentar agora" : "Try now"}
                </button>
              </div>
            )}
            {loaded && messages.length === 0 && (
              <p className="text-center text-xs text-[var(--muted)]">{s.empty}</p>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.senderId === currentUserId ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                    msg.senderId === currentUserId
                      ? "bg-[var(--brand)] text-white"
                      : "border border-[var(--line)] bg-white text-[var(--ink)]"
                  }`}
                >
                  <p>{msg.body}</p>
                  <p className="mt-1 text-[10px] opacity-80">
                    {new Date(msg.createdAt).toLocaleString(isPt ? "pt-BR" : "en-US", {
                      timeZone: "America/Sao_Paulo",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {sendError && (
            <p className="px-4 pb-2 text-sm text-[var(--danger)]" role="alert">
              {isPt
                ? "A mensagem não foi enviada. O texto continua abaixo: tente de novo."
                : "The message was not sent. Your text is still below: try again."}
            </p>
          )}
          <form onSubmit={sendMessage} className="flex gap-2 border-t border-[var(--line)] p-3">
            <label className="sr-only" htmlFor={`chat-${bookingId}`}>
              {s.placeholder}
            </label>
            <input
              id={`chat-${bookingId}`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={s.placeholder}
              className="gt-input flex-1"
            />
            <button type="submit" disabled={loading || !body.trim()} className="gt-btn gt-btn-primary">
              {loading ? (
                <>
                  <RouteDots />
                  <span className="sr-only">{isPt ? "Enviando" : "Sending"}</span>
                </>
              ) : (
                s.send
              )}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
