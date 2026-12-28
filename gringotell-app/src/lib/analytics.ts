import { prisma } from "@/lib/prisma";

const ALLOWED_EVENTS = new Set([
  "playbook_view",
  "playbook_cta_click",
  "package_view",
  "arrival_plan_created",
  "service_click",
  "checkout_started",
  "booking_created",
  "booking_paid",
  "specialist_confirmed",
  "booking_completed",
  "booking_cancelled",
  "dispute_opened",
  "review_submitted",
  "payout_released",
  "repeat_booking",
]);

export async function trackEvent(input: {
  name: string;
  path?: string;
  source?: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean | null>;
  isDemo?: boolean;
  isTest?: boolean;
}): Promise<void> {
  if (!ALLOWED_EVENTS.has(input.name)) return;

  await prisma.analyticsEvent.create({
    data: {
      name: input.name,
      path: input.path,
      source: input.source,
      entityId: input.entityId,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      isDemo: Boolean(input.isDemo),
      isTest: Boolean(input.isTest ?? input.isDemo),
    },
  });
}

export const BROWSER_NAVIGATION_EVENTS = new Set([
  "playbook_view",
  "playbook_cta_click",
  "package_view",
  "service_click",
  "arrival_plan_created",
]);
