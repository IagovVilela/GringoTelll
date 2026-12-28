import Link from "next/link";
import { APP_CONFIG } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { LogoGringoTell } from "./brand/LogoGringoTell";

export async function Footer() {
  const locale = await getLocale();
  const strings = t(locale);
  const isPt = locale === "pt";

  const groups = [
    {
      title: isPt ? "Chegar" : "Arrive",
      links: [
        { href: "/services", label: strings.nav.services },
        { href: "/packages", label: strings.nav.packages },
        { href: "/arrival", label: strings.nav.arrival },
        { href: "/playbooks", label: strings.nav.guides },
      ],
    },
    {
      title: isPt ? "Ajuda" : "Help",
      links: [
        {
          href: `https://wa.me/${APP_CONFIG.whatsappNumber.replace(/\D/g, "")}`,
          label: isPt ? "Suporte no WhatsApp" : "WhatsApp support",
        },
        { href: "/terms", label: isPt ? "Cancelamento e reembolso" : "Cancellation and refunds" },
        { href: "/report", label: isPt ? "Denunciar um problema" : "Report a problem" },
        { href: "/bookings", label: strings.nav.bookings },
      ],
    },
    {
      title: "GringoTell",
      links: [
        { href: "/specialists", label: isPt ? "Especialistas" : "Specialists" },
        { href: "/partners", label: strings.nav.partners },
        { href: "/terms", label: strings.nav.terms },
        { href: "/privacy", label: strings.nav.privacy },
      ],
    },
  ];

  return (
    <footer className="bg-[#072430] py-14 text-[var(--night-text)]">
      <div className="gt-container grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-3 text-2xl font-bold tracking-tight">
            <LogoGringoTell size={44} />
            {APP_CONFIG.name}
          </p>
          <p className="mt-2 text-[var(--night-muted)]">
            {isPt ? APP_CONFIG.taglinePt : APP_CONFIG.tagline}
          </p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <p className="font-semibold">{group.title}</p>
            <ul className="mt-2">
              {group.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="flex min-h-11 items-center text-[var(--night-muted)] hover:text-white hover:underline focus-visible:outline-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <p className="text-sm text-[var(--night-muted)] md:col-span-full">
          {isPt
            ? "As cenas em foto e vídeo são ilustrativas. As pessoas não são especialistas nem clientes do GringoTell."
            : "Photo and video scenes are illustrative. The people in them are not GringoTell specialists or clients."}
        </p>
      </div>
    </footer>
  );
}
