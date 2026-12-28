"use client";

import Link from "next/link";
import { useLocale } from "@/components/LocaleProvider";
import { InterruptedRoute } from "@/components/route/InterruptedRoute";

export default function ErrorPage({ unstable_retry }: { error: Error; unstable_retry: () => void }) {
  const { locale } = useLocale();
  const isPt = locale === "pt";

  return (
    <div className="gt-container max-w-3xl py-20">
      <InterruptedRoute
        heading="h1"
        isError
        title={isPt ? "Não foi possível abrir esta página" : "This page could not be opened"}
        description={
          isPt
            ? "O problema foi nosso. Tente de novo. Se continuar, volte ao início."
            : "This one is on us. Try again. If it keeps happening, go back to the home page."
        }
      >
        <button type="button" onClick={() => unstable_retry()} className="gt-btn gt-btn-primary">
          {isPt ? "Tentar de novo" : "Try again"}
        </button>
        <Link href="/" className="gt-btn gt-btn-secondary">
          {isPt ? "Ir para o início" : "Go to home"}
        </Link>
      </InterruptedRoute>
    </div>
  );
}
