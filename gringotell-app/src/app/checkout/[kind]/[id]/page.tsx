import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { CheckoutPanel } from "@/components/CheckoutPanel";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Checkout" : "Checkout" };
}

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ success?: string }>;
}) {
  const { success } = await searchParams;
  const user = await getCurrentUser();
  const { kind, id } = await params;
  if (!user) {
    redirect(`/login?next=/checkout/${kind}/${id}`);
  }
  if (kind !== "booking" && kind !== "package") redirect("/bookings");

  return <CheckoutPanel kind={kind} id={id} returned={success === "true"} />;
}
