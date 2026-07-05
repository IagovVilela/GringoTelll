import { destroySession } from "@/lib/auth";
import { jsonSuccess } from "@/lib/api";

export async function POST() {
  await destroySession();
  return jsonSuccess({ ok: true });
}
