"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/LocaleProvider";
import { InterruptedRoute } from "@/components/route/InterruptedRoute";
import { LoadingRoute } from "@/components/route/LoadingRoute";
import { RouteMotif } from "@/components/route/RouteMotif";
import { SuccessRoute } from "@/components/route/SuccessRoute";
import { checkoutView } from "@/lib/checkout-view";
import { formatBRL } from "@/lib/config";
import { formatDateTime, formatTimeRange } from "@/lib/format";
import { stepStates } from "@/lib/route";

type CheckoutPayload = {
  kind: "booking" | "package";
  title: string;
  titleEn: string;
  scopePt: string;
  scopeEn: string;
  specialistName: string;
  editHref: string;
  durationMin: number;
  holdActive: boolean;
  demo: boolean;
  test: boolean;
  fees: { platformFeeCents: number; specialistNetCents: number };
  policy: { bodyPt: string; bodyEn: string };
  booking: {
    id: string;
    totalCents: number;
    holdExpiresAt: string | null;
    paymentStatus: string;
    status: string;
    receiptRef: string | null;
    scheduledAt: string;
  };
};

type Method = "CARD" | "PIX";

const CONFIRM_EVERY_MS = 3000;
const CONFIRM_TRIES = 10;

export function CheckoutPanel({
  kind,
  id,
  returned = false,
}: {
  kind: "booking" | "package";
  id: string;
  /** The visitor just came back from the payment page, so the confirmation may still be on its way. */
  returned?: boolean;
}) {
  const { locale } = useLocale();
  const isPt = locale === "pt";
  const [data, setData] = useState<CheckoutPayload | null>(null);
  const [failed, setFailed] = useState<"missing" | "network" | null>(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState<Method | null>(null);
  const [fresh, setFresh] = useState(returned);
  const [tries, setTries] = useState(0);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/checkout/${kind}/${id}`);
      const payload = await res.json();
      if (payload.checkout) {
        setData(payload.checkout);
        setFailed(null);
      } else {
        setFailed(res.status === 404 ? "missing" : "network");
      }
    } catch {
      setFailed("network");
    }
  }, [kind, id]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  const view = data
    ? checkoutView({
        status: data.booking.status,
        paymentStatus: data.booking.paymentStatus,
        holdActive: data.holdActive,
      })
    : null;
  const awaitingReturn = returned && view === "pay";
  const confirming = awaitingReturn && tries < CONFIRM_TRIES;

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => {
      void load().finally(() => setTries((current) => current + 1));
    }, CONFIRM_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [confirming, tries, load]);

  async function pay(method: Method) {
    setPaying(method);
    setError("");
    try {
      const res = await fetch(`/api/checkout/${kind}/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, simulate: data?.demo }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setPaying(null);
        if (res.status === 409) {
          await load();
          return;
        }
        setError(
          isPt
            ? "O pagamento não foi concluído. Seu horário continua reservado. Tente de novo ou escolha outro método."
            : (payload.error ?? "The payment did not go through. Your time is still held. Try again or pick another method."),
        );
        return;
      }
      if (payload.checkoutUrl) {
        window.location.href = payload.checkoutUrl;
        return;
      }
      setFresh(true);
      await load();
      setPaying(null);
    } catch {
      setPaying(null);
      // The answer was lost, not necessarily the payment: read the real status before offering to pay again.
      await load();
      setError(
        isPt
          ? "A conexão caiu durante o pagamento. Conferimos o estado da reserva: se ela ainda aparece em aberto, tente de novo."
          : "The connection dropped during payment. We checked the booking: if it still shows as open, try again.",
      );
    }
  }

  if (!data) {
    return (
      <div className="gt-container py-12">
        {failed === null ? (
          <LoadingRoute
            label={isPt ? "Carregando o checkout" : "Loading the checkout"}
            onRetry={() => void load()}
            className="min-h-[50vh]"
          />
        ) : (
          <InterruptedRoute
            heading="h1"
            isError
            title={
              failed === "missing"
                ? isPt
                  ? "Reserva não encontrada"
                  : "Booking not found"
                : isPt
                  ? "Não foi possível carregar o checkout"
                  : "The checkout could not be loaded"
            }
            description={
              failed === "missing"
                ? isPt
                  ? "Ela pode pertencer a outra conta. Confira suas reservas."
                  : "It may belong to another account. Check your bookings."
                : isPt
                  ? "Nada foi cobrado agora. Confira a conexão e tente de novo."
                  : "Nothing was charged just now. Check your connection and try again."
            }
          >
            {failed === "network" && (
              <button
                type="button"
                className="gt-btn gt-btn-primary"
                onClick={() => {
                  setFailed(null);
                  void load();
                }}
              >
                {isPt ? "Tentar de novo" : "Try again"}
              </button>
            )}
            <Link href="/bookings" className="gt-btn gt-btn-secondary">
              {isPt ? "Ver reservas" : "View bookings"}
            </Link>
          </InterruptedRoute>
        )}
      </div>
    );
  }

  const title = isPt ? data.title : data.titleEn;
  const total = formatBRL(data.booking.totalCents, locale);
  const when = formatDateTime(data.booking.scheduledAt, locale);
  const range = formatTimeRange(data.booking.scheduledAt, data.durationMin, locale);
  const remaining =
    data.booking.holdExpiresAt && now
      ? Math.max(0, new Date(data.booking.holdExpiresAt).getTime() - now)
      : 0;
  const holdText =
    now > 0 && view === "pay"
      ? `${isPt ? "Horário reservado por" : "Time held for"} ${Math.max(1, Math.ceil(remaining / 60_000))} min`
      : "";
  const [timeState, paymentState, confirmationState] =
    view === "confirmed"
      ? stepStates([true, true, true])
      : view === "pay"
        ? stepStates([true, false, false])
        : (["current", "blocked", "blocked"] as const);

  const facts = (
    <dl className="gt-facts mt-6">
      <div>
        <dt>{isPt ? "Especialista responsável" : "Your specialist"}</dt>
        <dd>{data.specialistName}</dd>
      </div>
      <div>
        <dt>{isPt ? "Horário" : "Time"}</dt>
        <dd>
          {range} · {data.durationMin} min
        </dd>
      </div>
      <div className="col-span-2">
        <dt>{isPt ? "Data, no fuso do Rio (America/Sao_Paulo)" : "Date, Rio time (America/Sao_Paulo)"}</dt>
        <dd>{when}</dd>
      </div>
    </dl>
  );

  return (
    <div className="gt-container pb-28 pt-10 lg:pb-16">
      <RouteMotif
        className="mb-10 max-w-[620px]"
        locale={locale}
        label={isPt ? "Etapas da reserva" : "Booking steps"}
        milestones={[
          { id: "time", label: isPt ? "Horário" : "Time", state: timeState },
          { id: "payment", label: isPt ? "Pagamento" : "Payment", state: paymentState },
          { id: "confirmation", label: isPt ? "Confirmação" : "Confirmation", state: confirmationState },
        ]}
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <section>
          {view === "confirmed" && (
            <SuccessRoute
              fresh={fresh}
              title={
                data.booking.paymentStatus === "AUTHORIZED"
                  ? isPt
                    ? "Cartão autorizado"
                    : "Card authorized"
                  : data.booking.paymentStatus === "PAID"
                    ? isPt
                      ? "Pagamento registrado"
                      : "Payment recorded"
                    : isPt
                      ? "Reserva registrada"
                      : "Booking recorded"
              }
            >
              <p className="mt-3 text-lg font-semibold">{title}</p>
              {facts}
              {data.booking.receiptRef && (
                <p className="mt-5">
                  {isPt ? "Recibo" : "Receipt"}: <strong className="break-all">{data.booking.receiptRef}</strong>
                </p>
              )}
              <div className="mt-6 rounded-2xl bg-[var(--brand-soft)] p-5">
                <h2 className="font-semibold">{isPt ? "Próximo passo" : "Next step"}</h2>
                <p className="mt-1">
                  {isPt
                    ? `${data.specialistName} vai revisar o pedido. Depois do aceite, combine os detalhes pelo chat da reserva.`
                    : `${data.specialistName} will review the request. Once accepted, settle the details in the booking chat.`}
                </p>
                <Link
                  href={kind === "booking" ? `/bookings/${data.booking.id}` : "/bookings"}
                  className="gt-btn gt-btn-primary mt-4"
                >
                  {isPt ? "Abrir minha reserva" : "Open my booking"}
                </Link>
              </div>
            </SuccessRoute>
          )}

          {view === "pay" && (
            <>
              <h1 className="gt-h1">{isPt ? "Revisar e pagar" : "Review and pay"}</h1>
              <p className="mt-4 text-lg font-semibold">{title}</p>
              <p className="mt-1 text-[var(--muted)]">{isPt ? data.scopePt : data.scopeEn}</p>
              {facts}
              <a href={data.editHref} className="gt-link mt-4">
                {isPt ? "Editar data ou especialista" : "Edit date or specialist"}
              </a>
            </>
          )}

          {(view === "expired" || view === "cancelled" || view === "refundReview") && (
            <InterruptedRoute
              heading="h1"
              title={
                view === "expired"
                  ? isPt
                    ? "O horário não está mais reservado"
                    : "This time is no longer held"
                  : isPt
                    ? "Esta reserva foi cancelada"
                    : "This booking was cancelled"
              }
              description={
                view === "expired"
                  ? isPt
                    ? "O prazo para pagar terminou antes do pagamento. Escolha um horário de novo para continuar."
                    : "The time to pay ran out before a payment. Pick a time again to continue."
                  : view === "refundReview"
                    ? isPt
                      ? "Há um pagamento ligado a ela, e a equipe precisa revisar a devolução. Não pague de novo."
                      : "There is a payment attached to it, and the team has to review the refund. Do not pay again."
                    : isPt
                      ? "O valor foi devolvido."
                      : "The amount was refunded."
              }
            >
              {view === "expired" ? (
                <a href={data.editHref} className="gt-btn gt-btn-primary">
                  {isPt ? "Escolher outro horário" : "Pick another time"}
                </a>
              ) : (
                <Link href="/bookings" className="gt-btn gt-btn-primary">
                  {isPt ? "Ver reservas" : "View bookings"}
                </Link>
              )}
            </InterruptedRoute>
          )}

          {(data.demo || data.test) && (
            <p className="mt-6 rounded-xl bg-[var(--warning-soft)] px-4 py-3 text-sm">
              {data.demo
                ? isPt
                  ? "Checkout de demonstração. Não é uma venda real."
                  : "Demo checkout. This is not a real sale."
                : isPt
                  ? "Checkout de teste. Fora dos repasses e das métricas reais."
                  : "Test checkout. Excluded from payouts and real metrics."}
            </p>
          )}
        </section>

        <aside id="pay" className="gt-card h-fit scroll-mt-[var(--header-h)] lg:sticky lg:top-[calc(var(--header-h)+8px)]">
          <h2 className="font-semibold">
            {view === "pay" ? (isPt ? "Você paga" : "You pay") : isPt ? "Valor da reserva" : "Booking amount"}
          </h2>
          <p className="gt-price mt-2">{total}</p>
          <details className="mt-4 text-sm" open>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
              {isPt ? "Total linha a linha" : "Total line by line"}
            </summary>
            <dl className="mt-1 space-y-2">
              <div className="flex justify-between gap-4">
                <dt>{isPt ? "Total" : "Total"}</dt>
                <dd className="font-bold">{total}</dd>
              </div>
              <div className="flex justify-between gap-4 text-[var(--muted)]">
                <dt>{isPt ? "Taxa da plataforma incluída (20%)" : "Platform fee included (20%)"}</dt>
                <dd>{formatBRL(data.fees.platformFeeCents, locale)}</dd>
              </div>
              <div className="flex justify-between gap-4 text-[var(--muted)]">
                <dt>{isPt ? "Especialista recebe" : "Specialist receives"}</dt>
                <dd>{formatBRL(data.fees.specialistNetCents, locale)}</dd>
              </div>
            </dl>
          </details>
          <p className="mt-4 text-sm text-[var(--muted)]">{isPt ? data.policy.bodyPt : data.policy.bodyEn}</p>
          {holdText && (
            <p className="mt-4 text-sm font-semibold">
              {holdText}
              {remaining < 5 * 60_000 ? (isPt ? " · expira em breve" : " · expires soon") : ""}
            </p>
          )}

          {view === "pay" && !awaitingReturn && (
            <div className="mt-4 grid gap-2">
              <p className="text-sm text-[var(--muted)]">
                {isPt
                  ? "Pix confirma na hora. Cartão autoriza agora e captura quando o especialista aceitar."
                  : "Pix confirms immediately. Card is authorized now and captured when the specialist accepts."}
              </p>
              <button
                type="button"
                disabled={paying !== null}
                onClick={() => void pay("PIX")}
                className="gt-btn gt-btn-primary"
              >
                {isPt ? "Pagar com Pix" : "Pay with Pix"} · {total}
              </button>
              <button
                type="button"
                disabled={paying !== null}
                onClick={() => void pay("CARD")}
                className="gt-btn gt-btn-secondary"
              >
                {isPt ? "Pagar com cartão" : "Pay with card"} · {total}
              </button>
            </div>
          )}

          {paying && (
            <LoadingRoute
              compact
              className="mt-3"
              label={
                paying === "PIX"
                  ? isPt
                    ? "Processando o Pix"
                    : "Processing the Pix payment"
                  : isPt
                    ? "Autorizando o cartão"
                    : "Authorizing the card"
              }
              retryLabel={isPt ? "Conferir o pagamento" : "Check the payment"}
              onRetry={() => void load()}
            />
          )}

          {awaitingReturn &&
            (confirming ? (
              <LoadingRoute
                compact
                className="mt-3"
                label={isPt ? "Confirmando o pagamento" : "Confirming the payment"}
                timeoutMs={CONFIRM_EVERY_MS * CONFIRM_TRIES * 2}
              />
            ) : (
              <div className="mt-4" role="alert">
                <p className="text-sm">
                  {isPt
                    ? "A confirmação ainda não chegou. Não pague de novo antes de conferir."
                    : "The confirmation has not arrived yet. Do not pay again before checking."}
                </p>
                <button type="button" className="gt-btn gt-btn-primary mt-3 w-full" onClick={() => setTries(0)}>
                  {isPt ? "Conferir de novo" : "Check again"}
                </button>
              </div>
            ))}

          {error && view === "pay" && (
            <p className="mt-3 text-sm text-[var(--danger)]" role="alert">
              {error}
            </p>
          )}
        </aside>
      </div>

      {view === "pay" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <p>
              <strong className="block text-xl leading-tight">{total}</strong>
              <span className="text-sm text-[var(--muted)]">{holdText}</span>
            </p>
            <a href="#pay" className="gt-btn gt-btn-primary">
              {isPt ? "Ir ao pagamento" : "Go to payment"}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
