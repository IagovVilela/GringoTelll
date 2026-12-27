import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";

export async function POST(request: NextRequest) {
  const body = await request.json();
  if (!body.name) return jsonError("name required");
  await trackEvent({
    name: body.name,
    path: body.path,
    source: body.source,
    entityId: body.entityId,
  });
  return jsonSuccess({ ok: true });
}
