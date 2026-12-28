import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api";
import { BROWSER_NAVIGATION_EVENTS, trackEvent } from "@/lib/analytics";
import { checkoutIsTest, isDemoMode } from "@/lib/demo";

export async function POST(request: NextRequest) {
  const body = await request.json();
  if (!body.name) return jsonError("name required");
  if (!BROWSER_NAVIGATION_EVENTS.has(body.name)) {
    return jsonError("Only navigation events can be sent from the browser", 400);
  }
  await trackEvent({
    name: body.name,
    path: body.path,
    source: body.source,
    entityId: body.entityId,
    isDemo: isDemoMode(),
    isTest: checkoutIsTest(),
  });
  return jsonSuccess({ ok: true });
}
