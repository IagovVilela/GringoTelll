import { redirect } from "next/navigation";
import AdminDashboard from "@/components/AdminDashboard";
import { AdminPilotPanel } from "@/components/AdminPilotPanel";
import { getCurrentUser } from "@/lib/auth";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");

  return (
    <>
      <AdminPilotPanel />
      <AdminDashboard />
    </>
  );
}
