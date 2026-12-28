import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { CheckoutPanel } from "@/components/CheckoutPanel";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { kind, id } = await params;
  if (kind !== "booking" && kind !== "package") redirect("/bookings");

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <CheckoutPanel kind={kind} id={id} />
    </div>
  );
}
