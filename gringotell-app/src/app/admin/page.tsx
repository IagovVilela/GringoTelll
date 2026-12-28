import { redirect } from "next/navigation";
import AdminDashboard from "@/components/AdminDashboard";
import { AdminPilotPanel } from "@/components/AdminPilotPanel";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: locale === "pt" ? "Operação" : "Operations" };
}

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") {
    const locale = await getLocale();
    const isPt = locale === "pt";
    return (
      <div className="gt-container py-16">
        <h1 className="gt-h2">{isPt ? "Permissão negada" : "Permission denied"}</h1>
        <p className="mt-3">
          {isPt ? "Esta área é só para a operação da plataforma." : "This area is only for platform operations."}
        </p>
      </div>
    );
  }

  return (
    <div className="gt-ops">
      <div className="gt-container py-8">
        <h1 className="gt-h2">{(await getLocale()) === "pt" ? "Operação" : "Operations"}</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {(await getLocale()) === "pt"
            ? "Verificação, reservas, reembolsos, disputas e repasses."
            : "Verification, bookings, refunds, disputes, and payouts."}
        </p>
      </div>
      <AdminDashboard />
      <AdminPilotPanel />
    </div>
  );
}
