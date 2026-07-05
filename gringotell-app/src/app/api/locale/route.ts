import { NextRequest } from "next/server";
import { getLocale, setLocale } from "@/lib/locale";
import { jsonError, jsonSuccess } from "@/lib/api";
import type { Locale } from "@/lib/i18n";

export async function GET() {
  const locale = await getLocale();
  return jsonSuccess({ locale });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const locale = body.locale as Locale;

  if (locale !== "en" && locale !== "pt") {
    return jsonError("Invalid locale");
  }

  await setLocale(locale);
  return jsonSuccess({ locale });
}
