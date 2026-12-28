import type { Metadata } from "next";
import { Geist_Mono, Hanken_Grotesk } from "next/font/google";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { LocaleProvider } from "@/components/LocaleProvider";
import { PageTransition } from "@/components/route/PageTransition";
import { ToastProvider } from "@/components/ui";
import { APP_CONFIG } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import "./globals.css";
import "./marketing.css";
import "./brand.css";

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const tagline = locale === "pt" ? APP_CONFIG.taglinePt : APP_CONFIG.tagline;
  return {
    title: {
      default: `${APP_CONFIG.name} — ${tagline}`,
      template: `%s — ${APP_CONFIG.name}`,
    },
    description:
      locale === "pt"
        ? "Chegada acompanhada no Rio: especialista nomeado, preço fechado e limites claros."
        : "Assisted arrival in Rio: a named specialist, a closed price, and explicit limits.",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  return (
    <html
      lang={locale === "pt" ? "pt-BR" : "en"}
      data-scroll-behavior="smooth"
      className={`${hanken.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale}>
          <ToastProvider>
            <a href="#main" className="gt-btn gt-btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70]">
              {locale === "pt" ? "Pular para o conteúdo" : "Skip to content"}
            </a>
            <Header />
            <main id="main" className="flex-1">
              {children}
            </main>
            <Footer />
            <PageTransition />
          </ToastProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
