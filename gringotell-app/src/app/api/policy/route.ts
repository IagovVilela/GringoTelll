import { jsonSuccess } from "@/lib/api";
import { getActiveCancellationPolicy, publicCancellationPolicy } from "@/lib/policy";

export async function GET() {
  const policy = await getActiveCancellationPolicy();
  return jsonSuccess({ policy: publicCancellationPolicy(policy) });
}
