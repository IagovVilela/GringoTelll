import { APP_CONFIG } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";

export async function Footer() {
  const locale = await getLocale();
  const strings = t(locale);

  return (
    <footer className="border-t border-slate-200 bg-white py-8">
      <div className="mx-auto max-w-6xl px-4 text-center text-sm text-slate-500">
        <p>
          {APP_CONFIG.name} —{" "}
          {locale === "pt" ? APP_CONFIG.taglinePt : APP_CONFIG.tagline}
        </p>
        <p className="mt-1">
          {strings.footer.pilot}: {APP_CONFIG.pilotCity}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-4">
          <a href="/privacy" className="hover:text-emerald-600">
            {strings.nav.privacy}
          </a>
          <a href="/terms" className="hover:text-emerald-600">
            {strings.nav.terms}
          </a>
          <a href="/partners" className="hover:text-emerald-600">
            {strings.nav.partners}
          </a>
          <a
            href={`https://wa.me/${APP_CONFIG.whatsappNumber.replace(/\D/g, "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-emerald-600"
          >
            {strings.nav.whatsapp}
          </a>
        </div>
      </div>
    </footer>
  );
}
