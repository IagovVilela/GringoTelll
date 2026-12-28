"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import ReportsCharts from "@/components/admin/ReportsCharts";
import { LoadingRoute } from "@/components/route/LoadingRoute";
import { Badge, Card, ConfirmDialog, MediaPreviewModal, type MediaHint } from "@/components/ui";
import { MaskedInput } from "@/components/MaskedInput";
import { whatsappUrl } from "@/lib/phone";
import { parseBRLInputToCents } from "@/lib/format-input";
import { categoryDisplayName } from "@/lib/i18n";
import { slugify, stepsJsonToLines, stepsLinesToJson } from "@/lib/slug";
import {
  AUDIT_FILTER_CATEGORIES,
  formatAuditLog,
  formatAuditTimestamp,
  getAuditCategory,
  getAuditCategoryStyle,
  groupAuditLogsByDate,
  type AuditCategoryFilter,
  type AuditLogEntry,
} from "@/lib/audit-labels";

type BookingDialog =
  | { type: "cancel"; bookingId: string; serviceTitle: string }
  | { type: "open-dispute"; bookingId: string; serviceTitle: string }
  | { type: "resolve-dispute"; bookingId: string; serviceTitle: string };

const CANCELLABLE_STATUSES = new Set(["PENDING", "CONFIRMED", "IN_PROGRESS"]);

type Tab =
  | "overview"
  | "specialists"
  | "bookings"
  | "users"
  | "playbooks"
  | "services"
  | "categories"
  | "reports"
  | "payouts"
  | "audit";

type Stats = {
  users: number;
  specialists: number;
  bookings: number;
  demoBookings?: number;
  revenue: { _sum: { totalCents: number | null } };
};

type Specialist = {
  id: string;
  bio: string;
  languages: string;
  categories: string;
  city: string;
  verificationStatus: string;
  idDocumentUrl: string | null;
  videoIntroUrl: string | null;
  user: { id: string; name: string; email: string; phone: string | null };
  services: { id: string; title: string; isActive: boolean }[];
  _count: { bookings: number };
};

type Booking = {
  id: string;
  scheduledAt: string;
  status: string;
  paymentStatus: string;
  disputeStatus: string;
  disputeNotes: string | null;
  adminNotes: string | null;
  totalCents: number;
  client: { id: string; name: string; email: string };
  specialist: { user: { name: string; email: string } };
  service: {
    title: string;
    category: { slug: string; name: string; nameEn: string };
  };
};

type AppUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  nationality: string | null;
  phone: string | null;
  isBanned: boolean;
  banReason: string | null;
  createdAt: string;
  specialistProfile: { verificationStatus: string; city: string } | null;
};

type Playbook = {
  id: string;
  slug: string;
  title: string;
  titleEn: string;
  summary: string;
  summaryEn: string;
  content: string;
  contentEn: string;
  steps: string;
  stepsEn: string;
  categoryId: string;
  category: { slug: string; name: string; nameEn: string };
  published: boolean;
  estMinutes: number;
  city: string;
};

type Service = {
  id: string;
  specialistId: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  categoryId: string;
  category: { slug: string; name: string; nameEn: string };
  priceCents: number;
  durationMin: number;
  isActive: boolean;
  specialist: { user: { name: string; email: string } };
  _count: { bookings: number };
};

type Category = {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  isActive: boolean;
  sortOrder: number;
  _count: { services: number; playbooks: number };
};

type Payout = {
  id: string;
  amountCents: number;
  status: string;
  notes: string | null;
  paidAt: string | null;
  eligibleAt: string | null;
  createdAt: string;
  specialist: { user: { name: string; email: string } };
  booking: {
    id: string;
    service: { title: string };
  } | null;
  packageBooking: {
    id: string;
    package: { title: string };
  } | null;
};

type AuditLog = AuditLogEntry;

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T | null> {
  const res = await fetch(url, init);
  if (res.status === 401) return null;

  const text = await res.text();
  if (!text) {
    console.error(`API ${url} returned empty response (${res.status})`);
    return null;
  }

  try {
    const data = JSON.parse(text) as T & { error?: string };
    if (!res.ok) {
      console.error(`API ${url} error:`, data.error ?? res.status);
      return null;
    }
    return data;
  } catch {
    console.error(`API ${url} returned invalid JSON (${res.status})`);
    return null;
  }
}

function formatBRL(cents: number, locale: "en" | "pt" = "pt") {
  return new Intl.NumberFormat(locale === "pt" ? "pt-BR" : "en-US", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

function statusLabel(status: string, locale: "en" | "pt") {
  const labels: Record<string, { en: string; pt: string }> = {
    APPROVED: { en: "Approved", pt: "Aprovado" },
    REJECTED: { en: "Rejected", pt: "Rejeitado" },
    PENDING: { en: "Pending", pt: "Pendente" },
    HOLDING: { en: "Time held", pt: "Horário reservado" },
    CONFIRMED: { en: "Confirmed", pt: "Confirmado" },
    IN_PROGRESS: { en: "In progress", pt: "Em andamento" },
    COMPLETED: { en: "Completed", pt: "Concluído" },
    CANCELLED: { en: "Cancelled", pt: "Cancelado" },
    PAID: { en: "Paid", pt: "Pago" },
    AUTHORIZED: { en: "Authorized", pt: "Autorizado" },
    REFUNDED: { en: "Refunded", pt: "Reembolsado" },
    OPEN: { en: "Open", pt: "Aberta" },
    RESOLVED: { en: "Resolved", pt: "Resolvida" },
    NONE: { en: "None", pt: "Nenhuma" },
  };
  return labels[status]?.[locale] ?? status;
}

function StatusBadge({ status, locale = "en" }: { status: string; locale?: "en" | "pt" }) {
  const variant =
    status === "APPROVED" || status === "COMPLETED" || status === "PAID"
      ? "success"
      : status === "PENDING" || status === "OPEN"
        ? "warning"
        : "default";
  return <Badge variant={variant}>{statusLabel(status, locale)}</Badge>;
}

function maskPhone(phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  return `•••• ${digits.slice(-4)}`;
}

function SpecialistContactLinks({
  phone,
  idDocumentUrl,
  videoIntroUrl,
  labels,
}: {
  phone: string | null;
  idDocumentUrl: string | null;
  videoIntroUrl: string | null;
  labels: {
    contactWhatsApp: string;
    noPhone: string;
    viewIdDoc: string;
    noIdDoc: string;
    viewVideo: string;
    noVideo: string;
    closePreview: string;
    previewUnavailable: string;
  };
}) {
  const wa = phone ? whatsappUrl(phone) : "";
  const [preview, setPreview] = useState<{
    url: string;
    title: string;
    hint: MediaHint;
  } | null>(null);

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {phone && wa ? (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--brand)] underline"
          >
            {labels.contactWhatsApp}: {maskPhone(phone)}
          </a>
        ) : (
          <span className="text-[var(--muted)]">{labels.noPhone}</span>
        )}
        {idDocumentUrl ? (
          <button
            type="button"
            onClick={() =>
              setPreview({
                url: idDocumentUrl,
                title: labels.viewIdDoc,
                hint: "document",
              })
            }
            className="text-[var(--brand)] underline"
          >
            {labels.viewIdDoc}
          </button>
        ) : (
          <span className="text-[var(--muted)]">{labels.noIdDoc}</span>
        )}
        {videoIntroUrl ? (
          <button
            type="button"
            onClick={() =>
              setPreview({
                url: videoIntroUrl,
                title: labels.viewVideo,
                hint: "video",
              })
            }
            className="text-[var(--brand)] underline"
          >
            {labels.viewVideo}
          </button>
        ) : (
          <span className="text-[var(--muted)]">{labels.noVideo}</span>
        )}
      </div>
      <MediaPreviewModal
        open={Boolean(preview)}
        url={preview?.url ?? ""}
        title={preview?.title ?? ""}
        closeLabel={labels.closePreview}
        unavailableLabel={labels.previewUnavailable}
        hint={preview?.hint}
        onClose={() => setPreview(null)}
      />
    </>
  );
}

export default function AdminDashboard() {
  const router = useRouter();
  const { locale, strings } = useLocale();
  const t = strings.admin;

  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [pending, setPending] = useState<Specialist[]>([]);
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [serviceSpecialists, setServiceSpecialists] = useState<Specialist[]>([]);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showNewService, setShowNewService] = useState(false);
  const [deleteServiceTarget, setDeleteServiceTarget] = useState<Service | null>(null);
  const [serviceError, setServiceError] = useState("");
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [pendingPayouts, setPendingPayouts] = useState<
    {
      bookingId: string;
      specialistName: string;
      serviceTitle: string;
      payoutCents: number;
    }[]
  >([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditFilter, setAuditFilter] = useState<"all" | AuditCategoryFilter>("all");
  const [report, setReport] = useState<{
    summary: {
      totalBookings: number;
      completedBookings: number;
      cancelledBookings: number;
      openDisputes: number;
      revenueCents: number;
      platformFeeCents: number;
    };
    byStatus: { status: string; _count: number | { _all: number } }[];
    categoryBreakdown: {
      title: string;
      category: string;
      count: number;
      revenueCents: number;
    }[];
    cityBreakdown: { city: string; specialistName: string; count: number }[];
  } | null>(null);

  const [specialistFilter, setSpecialistFilter] = useState("");
  const [bookingFilter, setBookingFilter] = useState({ status: "", dispute: "" });
  const [reportFilters, setReportFilters] = useState({
    dateFrom: "",
    dateTo: "",
    city: "",
    category: "",
  });
  const [editingPlaybook, setEditingPlaybook] = useState<Playbook | null>(null);
  const [newPlaybook, setNewPlaybook] = useState(false);
  const [playbookSlug, setPlaybookSlug] = useState("");
  const [playbookMessage, setPlaybookMessage] = useState("");
  const [bookingDialog, setBookingDialog] = useState<BookingDialog | null>(null);
  const [disputeNotesInput, setDisputeNotesInput] = useState("");
  const [actionError, setActionError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [specialistDecision, setSpecialistDecision] = useState<{
    id: string;
    name: string;
    status: "APPROVED" | "REJECTED";
  } | null>(null);
  const [refundTarget, setRefundTarget] = useState<{ id: string; title: string } | null>(null);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: t.tabOverview },
    { id: "specialists", label: t.tabSpecialists },
    { id: "bookings", label: t.tabBookings },
    { id: "users", label: t.tabUsers },
    { id: "playbooks", label: t.tabPlaybooks },
    { id: "services", label: t.tabServices },
    { id: "categories", label: t.tabCategories },
    { id: "reports", label: t.tabReports },
    { id: "payouts", label: t.tabPayouts },
    { id: "audit", label: t.tabAudit },
  ];

  const loadOverview = useCallback(async () => {
    const data = await apiFetch<{
      pendingSpecialists: Specialist[];
      stats: Stats;
    }>("/api/admin");
    if (!data) {
      router.push("/login");
      return;
    }
    setPending(data.pendingSpecialists);
    setStats(data.stats);
    setLoading(false);
  }, [router]);

  const loadSpecialists = useCallback(async () => {
    const q = specialistFilter ? `?status=${specialistFilter}` : "";
    const data = await apiFetch<{ specialists: Specialist[] }>(
      `/api/admin/specialists${q}`,
    );
    if (data) setSpecialists(data.specialists);
  }, [specialistFilter]);

  const loadBookings = useCallback(async () => {
    const params = new URLSearchParams();
    if (bookingFilter.status) params.set("status", bookingFilter.status);
    if (bookingFilter.dispute) params.set("disputeStatus", bookingFilter.dispute);
    const q = params.toString() ? `?${params}` : "";
    const data = await apiFetch<{ bookings: Booking[] }>(
      `/api/admin/bookings${q}`,
    );
    if (data) setBookings(data.bookings);
  }, [bookingFilter]);

  const loadUsers = useCallback(async () => {
    const data = await apiFetch<{ users: AppUser[] }>("/api/admin/users");
    if (data) setUsers(data.users);
  }, []);

  const loadPlaybooks = useCallback(async () => {
    const data = await apiFetch<{ playbooks: Playbook[] }>("/api/admin/playbooks");
    if (data) setPlaybooks(data.playbooks);
  }, []);

  const loadCategories = useCallback(async () => {
    const data = await apiFetch<{ categories: Category[] }>("/api/admin/categories");
    if (data) setCategories(data.categories);
  }, []);

  const loadServices = useCallback(async () => {
    const data = await apiFetch<{ services: Service[] }>("/api/admin/services");
    if (data) setServices(data.services);
  }, []);

  const loadServiceSpecialists = useCallback(async () => {
    const data = await apiFetch<{ specialists: Specialist[] }>(
      "/api/admin/specialists?status=APPROVED",
    );
    if (data) setServiceSpecialists(data.specialists);
  }, []);

  const loadReports = useCallback(async () => {
    const params = new URLSearchParams();
    if (reportFilters.dateFrom) params.set("dateFrom", reportFilters.dateFrom);
    if (reportFilters.dateTo) params.set("dateTo", reportFilters.dateTo);
    if (reportFilters.city) params.set("city", reportFilters.city);
    if (reportFilters.category) params.set("category", reportFilters.category);
    const data = await apiFetch<typeof report>(
      `/api/admin/reports?${params}`,
    );
    if (data) setReport(data);
  }, [reportFilters]);

  const loadPayouts = useCallback(async () => {
    const data = await apiFetch<{
      payouts: Payout[];
      pendingPayouts: typeof pendingPayouts;
    }>("/api/admin/payouts");
    if (data) {
      setPayouts(data.payouts);
      setPendingPayouts(data.pendingPayouts);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    const data = await apiFetch<{ logs: AuditLog[] }>("/api/admin/audit?limit=100");
    if (data) setAuditLogs(data.logs);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadOverview();
      void loadCategories();
    });
  }, [loadOverview, loadCategories]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "specialists") void loadSpecialists();
      if (tab === "bookings") void loadBookings();
      if (tab === "users") void loadUsers();
      if (tab === "playbooks") {
        void loadPlaybooks();
        void loadCategories();
      }
      if (tab === "categories") void loadCategories();
      if (tab === "services") {
        void loadServices();
        void loadServiceSpecialists();
        void loadCategories();
      }
      if (tab === "reports") {
        void loadReports();
        void loadCategories();
      }
      if (tab === "payouts") void loadPayouts();
      if (tab === "audit") void loadAudit();
    });
  }, [
    tab,
    loadSpecialists,
    loadBookings,
    loadUsers,
    loadPlaybooks,
    loadServices,
    loadCategories,
    loadServiceSpecialists,
    loadReports,
    loadPayouts,
    loadAudit,
  ]);

  async function patchBooking(
    bookingId: string,
    body: Record<string, unknown>,
  ): Promise<boolean> {
    const res = await fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, ...body }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setActionError((data as { error?: string }).error ?? t.actionFailed);
      return false;
    }
    await loadBookings();
    return true;
  }

  function closeBookingDialog() {
    setBookingDialog(null);
    setDisputeNotesInput("");
    setActionError("");
  }

  async function confirmBookingDialog() {
    if (!bookingDialog) return;

    if (bookingDialog.type === "cancel") {
      const ok = await patchBooking(bookingDialog.bookingId, {
        status: "CANCELLED",
      });
      if (ok) closeBookingDialog();
      return;
    }

    if (bookingDialog.type === "open-dispute") {
      const notes = disputeNotesInput.trim();
      if (!notes) {
        setActionError(t.disputeNotesRequired);
        return;
      }
      const ok = await patchBooking(bookingDialog.bookingId, {
        disputeStatus: "OPEN",
        disputeNotes: notes,
      });
      if (ok) closeBookingDialog();
      return;
    }

    if (bookingDialog.type === "resolve-dispute") {
      const ok = await patchBooking(bookingDialog.bookingId, {
        disputeStatus: "RESOLVED",
      });
      if (ok) closeBookingDialog();
    }
  }

  async function updateSpecialistStatus(id: string, status: "APPROVED" | "REJECTED") {
    await fetch("/api/admin/specialists", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ specialistId: id, status }),
    });
    loadOverview();
    loadSpecialists();
  }

  async function banUser(id: string, isBanned: boolean) {
    const banReason = isBanned
      ? prompt(t.banReasonPrompt) ?? t.banDefaultReason
      : undefined;
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: id, isBanned, banReason }),
    });
    loadUsers();
  }

  async function resetPassword(id: string) {
    const newPassword = prompt(t.resetPasswordPrompt);
    if (!newPassword) return;
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: id, newPassword }),
    });
    alert(t.passwordResetDone);
  }

  async function toggleService(id: string, isActive: boolean) {
    await fetch("/api/admin/services", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serviceId: id, isActive }),
    });
    loadServices();
  }

  async function saveService(e: React.FormEvent<HTMLFormElement>, serviceId?: string) {
    e.preventDefault();
    setServiceError("");
    const form = new FormData(e.currentTarget);
    const priceCents = parseBRLInputToCents(form.get("priceCents") as string);

    const payload = {
      title: form.get("title") as string,
      titleEn: form.get("titleEn") as string,
      description: form.get("description") as string,
      descriptionEn: form.get("descriptionEn") as string,
      categoryId: form.get("categoryId") as string,
      priceCents,
      durationMin: Number(form.get("durationMin")),
      ...(serviceId
        ? { serviceId }
        : { specialistId: form.get("specialistId") as string }),
    };

    const res = await fetch("/api/admin/services", {
      method: serviceId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setServiceError((data as { error?: string }).error ?? t.actionFailed);
      return;
    }

    setEditingService(null);
    setShowNewService(false);
    loadServices();
  }

  async function confirmDeleteService() {
    if (!deleteServiceTarget) return;
    const res = await fetch(
      `/api/admin/services?serviceId=${deleteServiceTarget.id}`,
      { method: "DELETE" },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setServiceError((data as { error?: string }).error ?? t.deleteServiceBlocked);
      setDeleteServiceTarget(null);
      return;
    }
    setDeleteServiceTarget(null);
    loadServices();
  }


  async function saveCategory(e: React.FormEvent<HTMLFormElement>, id?: string) {
    e.preventDefault();
    setCategoryError("");
    const form = new FormData(e.currentTarget);

    const payload = {
      ...(id ? { id } : {}),
      slug: (form.get("slug") as string).toUpperCase(),
      name: form.get("name") as string,
      nameEn: form.get("nameEn") as string,
      sortOrder: Number(form.get("sortOrder")) || 0,
      isActive: form.get("isActive") === "on",
    };

    const res = await fetch("/api/admin/categories", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setCategoryError((data as { error?: string }).error ?? t.actionFailed);
      return;
    }

    setEditingCategory(null);
    setShowNewCategory(false);
    loadCategories();
  }

  async function deleteCategory(cat: Category) {
    if (!confirm(t.deleteCategoryConfirm)) return;
    const res = await fetch(`/api/admin/categories?id=${cat.id}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    if ((data as { softDeleted?: boolean }).softDeleted) {
      alert(t.cannotDeleteCategory);
    }
    loadCategories();
  }

  async function toggleCategoryActive(id: string, isActive: boolean) {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    loadCategories();
  }

  async function createPayout(bookingId: string) {
    await fetch("/api/admin/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId }),
    });
    loadPayouts();
  }

  async function markPayoutPaid(id: string) {
    await fetch("/api/admin/payouts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payoutId: id,
        status: "PAID",
        receiptRef: window.prompt("Receipt / transfer reference") ?? undefined,
      }),
    });
    loadPayouts();
  }

  async function savePlaybook(form: FormData, id?: string) {
    const title = (form.get("title") as string)?.trim();
    const rawSlug = (form.get("slug") as string)?.trim();
    const slug = slugify(rawSlug || title);

    if (!slug) {
      setPlaybookMessage("Slug inválido. Use letras minúsculas e hífens.");
      return;
    }

    const stepsText = (form.get("steps") as string) ?? "";
    const stepsEnText = (form.get("stepsEn") as string) ?? "";

    const payload = {
      slug,
      title,
      titleEn: (form.get("titleEn") as string)?.trim(),
      summary: (form.get("summary") as string)?.trim() ?? "",
      summaryEn: (form.get("summaryEn") as string)?.trim() ?? "",
      categoryId: form.get("categoryId") as string,
      content: (form.get("content") as string)?.trim() ?? "",
      contentEn: (form.get("contentEn") as string)?.trim() ?? "",
      steps: stepsLinesToJson(stepsText),
      stepsEn: stepsLinesToJson(stepsEnText || stepsText),
      estMinutes: parseInt(form.get("estMinutes") as string, 10) || 30,
      city: (form.get("city") as string)?.trim() || "Rio de Janeiro",
      published: form.get("published") === "on",
      ...(id ? { id } : {}),
    };

    const res = await fetch("/api/admin/playbooks", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      setPlaybookMessage("Erro ao salvar o guia. Verifique slug único e campos obrigatórios.");
      return;
    }

    setPlaybookMessage(t.playbookSaved);
    setEditingPlaybook(null);
    setNewPlaybook(false);
    setPlaybookSlug("");
    loadPlaybooks();
  }

  async function deletePlaybook(id: string) {
    if (!confirm(t.deleteConfirm)) return;
    await fetch(`/api/admin/playbooks?id=${id}`, { method: "DELETE" });
    loadPlaybooks();
  }

  if (loading) {
    return (
      <LoadingRoute
        className="mx-auto max-w-6xl px-4"
        label={locale === "pt" ? "Carregando a operação" : "Loading operations"}
        onRetry={() => void loadOverview()}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mt-2 flex flex-wrap gap-2 border-b border-[var(--line)] pb-4">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === item.id
                ? "bg-[var(--brand)] text-white"
                : "bg-[var(--background)] text-[var(--ink)] hover:bg-[var(--line)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-semibold" htmlFor="admin-search">
        {locale === "pt" ? "Buscar" : "Search"}
      </label>
      <input
        id="admin-search"
        className="gt-input mt-1 max-w-md"
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        placeholder={locale === "pt" ? "Nome, e-mail ou serviço" : "Name, email, or service"}
      />

      {tab === "overview" && stats && (
        <div className="mt-6 space-y-8">
          <section>
            <h2 className="text-xl font-semibold">{t.pending}</h2>
            {pending.length === 0 ? (
              <p className="mt-4 text-[var(--muted)]">{t.noPending}</p>
            ) : (
              <div className="mt-4 space-y-4">
                {pending
                  .filter((sp) =>
                    `${sp.user.name} ${sp.user.email}`.toLowerCase().includes(searchQuery.toLowerCase()),
                  )
                  .map((sp) => (
                  <Card key={sp.id}>
                    <p className="font-semibold">{sp.user.name}</p>
                    <p className="text-sm text-[var(--muted)]">{sp.user.email}</p>
                    <p className="mt-2 text-sm">{sp.bio}</p>
                    <SpecialistContactLinks
                      phone={sp.user.phone}
                      idDocumentUrl={sp.idDocumentUrl}
                      videoIntroUrl={sp.videoIntroUrl}
                      labels={{
                        contactWhatsApp: t.contactWhatsApp,
                        noPhone: t.noPhone,
                        viewIdDoc: t.viewIdDoc,
                        noIdDoc: t.noIdDoc,
                        viewVideo: t.viewVideo,
                        noVideo: t.noVideo,
                        closePreview: t.closePreview,
                        previewUnavailable: t.previewUnavailable,
                      }}
                    />
                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => setSpecialistDecision({ id: sp.id, name: sp.user.name, status: "APPROVED" })}
                        className="gt-btn gt-btn-primary"
                      >
                        {t.approve}
                      </button>
                      <button
                        onClick={() => setSpecialistDecision({ id: sp.id, name: sp.user.name, status: "REJECTED" })}
                        className="gt-btn gt-btn-danger"
                      >
                        {t.reject}
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <dl className="gt-ops-strip">
            {[
              { label: t.users, value: stats.users },
              { label: t.specialists, value: stats.specialists },
              { label: locale === "pt" ? "Agendamentos reais" : "Real bookings", value: stats.bookings },
              {
                label: locale === "pt" ? "Demo/QA" : "Demo/QA",
                value: stats.demoBookings ?? 0,
              },
              {
                label: t.revenue,
                value: formatBRL(stats.revenue._sum.totalCents ?? 0, locale),
              },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-[var(--muted)]">{item.label}</dt>
                <dd className="mt-1 text-lg font-bold">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {tab === "specialists" && (
        <div className="mt-6 space-y-4">
          <select
            value={specialistFilter}
            onChange={(e) => setSpecialistFilter(e.target.value)}
            className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
          >
            <option value="">{t.allStatuses}</option>
            <option value="PENDING">{locale === "pt" ? "Pendente" : "Pending"}</option>
            <option value="APPROVED">{locale === "pt" ? "Aprovado" : "Approved"}</option>
            <option value="REJECTED">{locale === "pt" ? "Rejeitado" : "Rejected"}</option>
          </select>

          {specialists.map((sp) => (
            <Card key={sp.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{sp.user.name}</p>
                  <p className="text-sm text-[var(--muted)]">{sp.user.email}</p>
                  <p className="mt-1 text-sm">
                    {sp.city} · {sp.languages} · {sp.categories}
                  </p>
                  <p className="mt-2 text-sm text-[var(--ink)]">{sp.bio}</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {sp._count.bookings} {t.bookings.toLowerCase()} ·{" "}
                    {sp.services.length} {t.servicesCount}
                  </p>
                </div>
                <StatusBadge status={sp.verificationStatus} />
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                <SpecialistContactLinks
                  phone={sp.user.phone}
                  idDocumentUrl={sp.idDocumentUrl}
                  videoIntroUrl={sp.videoIntroUrl}
                  labels={{
                    contactWhatsApp: t.contactWhatsApp,
                    noPhone: t.noPhone,
                    viewIdDoc: t.viewIdDoc,
                    noIdDoc: t.noIdDoc,
                    viewVideo: t.viewVideo,
                    noVideo: t.noVideo,
                    closePreview: t.closePreview,
                    previewUnavailable: t.previewUnavailable,
                  }}
                />
              </div>
              {sp.verificationStatus === "PENDING" && (
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => updateSpecialistStatus(sp.id, "APPROVED")}
                    className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-sm text-white"
                  >
                    {t.approve}
                  </button>
                  <button
                    onClick={() => updateSpecialistStatus(sp.id, "REJECTED")}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600"
                  >
                    {t.reject}
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === "bookings" && (
        <div className="mt-6 space-y-4">
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t.disputeHelp}
          </p>

          <div className="flex flex-wrap gap-2">
            <select
              value={bookingFilter.status}
              onChange={(e) =>
                setBookingFilter((f) => ({ ...f, status: e.target.value }))
              }
              className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
            >
              <option value="">{t.allStatuses}</option>
              {["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map(
                (s) => (
                  <option key={s} value={s}>
                    {statusLabel(s, locale)}
                  </option>
                ),
              )}
            </select>
            <select
              value={bookingFilter.dispute}
              onChange={(e) =>
                setBookingFilter((f) => ({ ...f, dispute: e.target.value }))
              }
              className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
            >
              <option value="">{t.allDisputes}</option>
              <option value="OPEN">{statusLabel("OPEN", locale)}</option>
              <option value="RESOLVED">{statusLabel("RESOLVED", locale)}</option>
              <option value="NONE">{statusLabel("NONE", locale)}</option>
            </select>
          </div>

          {bookings.length === 0 ? (
            <p className="text-[var(--muted)]">{t.noBookings}</p>
          ) : (
            bookings
              .filter((b) =>
                `${b.service.title} ${b.client.name} ${b.specialist.user.name}`
                  .toLowerCase()
                  .includes(searchQuery.toLowerCase()),
              )
              .map((b) => (
              <Card key={b.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{b.service.title}</p>
                    <p className="text-sm text-[var(--muted)]">
                      {b.client.name} → {b.specialist.user.name}
                    </p>
                    <p className="text-sm text-[var(--muted)]">
                      {new Date(b.scheduledAt).toLocaleString(locale === "pt" ? "pt-BR" : "en-US", {
                        timeZone: "America/Sao_Paulo",
                        dateStyle: "medium",
                        timeStyle: "short",
                      })} ·{" "}
                      {formatBRL(b.totalCents, locale)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <StatusBadge status={b.status} locale={locale} />
                    {b.disputeStatus !== "NONE" && (
                      <Badge variant="warning">{statusLabel(b.disputeStatus, locale)}</Badge>
                    )}
                  </div>
                </div>
                {b.disputeNotes && (
                  <p className="mt-2 text-sm text-amber-800">
                    {t.disputeNotes}: {b.disputeNotes}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {CANCELLABLE_STATUSES.has(b.status) && (
                    <button
                      type="button"
                      onClick={() =>
                        setBookingDialog({
                          type: "cancel",
                          bookingId: b.id,
                          serviceTitle: b.service.title,
                        })
                      }
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                    >
                      {t.cancelBooking}
                    </button>
                  )}
                  <button
                    type="button"
                    className="gt-btn gt-btn-danger"
                    onClick={() => setRefundTarget({ id: b.id, title: b.service.title })}
                  >
                    {locale === "pt" ? "Reembolsar" : "Refund"}
                  </button>
                  {b.disputeStatus === "OPEN" ? (
                    <button
                      type="button"
                      onClick={() =>
                        setBookingDialog({
                          type: "resolve-dispute",
                          bookingId: b.id,
                          serviceTitle: b.service.title,
                        })
                      }
                      className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-sm text-white hover:bg-[var(--brand-dark)]"
                    >
                      {t.resolveDispute}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDisputeNotesInput(b.disputeNotes ?? "");
                        setBookingDialog({
                          type: "open-dispute",
                          bookingId: b.id,
                          serviceTitle: b.service.title,
                        });
                      }}
                      className="rounded-lg border border-amber-200 px-3 py-1.5 text-sm text-amber-700 hover:bg-amber-50"
                    >
                      {t.openDispute}
                    </button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "users" && (
        <div className="mt-6 space-y-3">
          {users.map((u) => (
            <Card key={u.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {u.name}{" "}
                    {u.isBanned && (
                      <Badge variant="warning">{t.banned}</Badge>
                    )}
                  </p>
                  <p className="text-sm text-[var(--muted)]">
                    {u.email} · {u.role}
                  </p>
                  {u.banReason && (
                    <p className="text-xs text-red-600">{u.banReason}</p>
                  )}
                </div>
                {u.role !== "ADMIN" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => banUser(u.id, !u.isBanned)}
                      className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm"
                    >
                      {u.isBanned ? t.unban : t.ban}
                    </button>
                    <button
                      onClick={() => resetPassword(u.id)}
                      className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm"
                    >
                      {t.resetPassword}
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "playbooks" && (
        <div className="mt-6 space-y-4">
          <p className="rounded-lg bg-[var(--brand-soft)] px-4 py-3 text-sm text-[var(--brand-dark)]">
            {t.playbookHelp}
          </p>

          {playbookMessage && (
            <p className="rounded-lg bg-[var(--background)] px-4 py-2 text-sm text-[var(--ink)]">
              {playbookMessage}
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              setNewPlaybook(true);
              setEditingPlaybook(null);
              setPlaybookSlug("");
              setPlaybookMessage("");
            }}
            className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white"
          >
            {t.newPlaybook}
          </button>

          {(newPlaybook || editingPlaybook) && (
            <Card>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  savePlaybook(
                    new FormData(e.currentTarget),
                    editingPlaybook?.id,
                  );
                }}
                className="space-y-4"
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">
                      {t.titlePt}
                    </label>
                    <input
                      name="title"
                      defaultValue={editingPlaybook?.title}
                      required
                      onChange={(e) => {
                        if (!editingPlaybook && !playbookSlug) {
                          setPlaybookSlug(slugify(e.target.value));
                        }
                      }}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">
                      {t.titleEn}
                    </label>
                    <input
                      name="titleEn"
                      defaultValue={editingPlaybook?.titleEn}
                      required
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">
                      {t.playbookSlug}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        name="slug"
                        value={
                          editingPlaybook
                            ? editingPlaybook.slug
                            : playbookSlug
                        }
                        onChange={(e) => setPlaybookSlug(slugify(e.target.value))}
                        required
                        readOnly={Boolean(editingPlaybook)}
                        placeholder="como-pegar-onibus"
                        className="min-w-[200px] flex-1 rounded-lg border px-3 py-2 text-sm"
                      />
                      {!editingPlaybook && (
                        <button
                          type="button"
                          className="rounded-lg border px-3 py-2 text-sm"
                          onClick={() => {
                            const titleInput = document.querySelector<HTMLInputElement>(
                              'input[name="title"]',
                            );
                            if (titleInput?.value) {
                              setPlaybookSlug(slugify(titleInput.value));
                            }
                          }}
                        >
                          {t.generateSlug}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">{t.playbookSlugHint}</p>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.summaryPt}
                    </label>
                    <input
                      name="summary"
                      defaultValue={editingPlaybook?.summary}
                      placeholder="Texto curto que aparece no card"
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.summaryEn}
                    </label>
                    <input
                      name="summaryEn"
                      defaultValue={editingPlaybook?.summaryEn}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Categoria
                    </label>
                    <select
                      name="categoryId"
                      defaultValue={editingPlaybook?.categoryId ?? categories[0]?.id}
                      required
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {categoryDisplayName(locale, c)} ({c.slug})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.playbookEstMinutes}
                    </label>
                    <input
                      name="estMinutes"
                      type="number"
                      min={5}
                      defaultValue={editingPlaybook?.estMinutes ?? 30}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.playbookCity}
                    </label>
                    <input
                      name="city"
                      defaultValue={editingPlaybook?.city ?? "Rio de Janeiro"}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    {t.contentPt}
                  </label>
                  <p className="mb-1 text-xs text-[var(--muted)]">{t.playbookContentHint}</p>
                  <textarea
                    name="content"
                    rows={6}
                    defaultValue={editingPlaybook?.content}
                    className="w-full rounded-lg border px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    {t.contentEn}
                  </label>
                  <textarea
                    name="contentEn"
                    rows={6}
                    defaultValue={editingPlaybook?.contentEn}
                    className="w-full rounded-lg border px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.playbookStepsPt}
                    </label>
                    <p className="mb-1 text-xs text-[var(--muted)]">{t.playbookStepsHint}</p>
                    <textarea
                      name="steps"
                      rows={6}
                      defaultValue={stepsJsonToLines(editingPlaybook?.steps)}
                      placeholder={"Vá até o ponto de ônibus\nDê sinal com a mão\nPague a passagem"}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.playbookStepsEn}
                    </label>
                    <textarea
                      name="stepsEn"
                      rows={6}
                      defaultValue={stepsJsonToLines(editingPlaybook?.stepsEn)}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    name="published"
                    type="checkbox"
                    defaultChecked={editingPlaybook?.published ?? true}
                  />
                  {t.published}
                </label>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white"
                  >
                    {t.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPlaybook(false);
                      setEditingPlaybook(null);
                      setPlaybookSlug("");
                    }}
                    className="rounded-lg border px-4 py-2 text-sm"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            </Card>
          )}

          {playbooks.map((pb) => (
            <Card key={pb.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{pb.title}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {categoryDisplayName(locale, pb.category)} · ~{pb.estMinutes} min ·{" "}
                    <code className="rounded bg-[var(--background)] px-1">{pb.slug}</code>
                  </p>
                  {pb.summary && (
                    <p className="mt-1 text-sm text-[var(--muted)] line-clamp-2">{pb.summary}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!pb.published && <Badge variant="warning">{t.draft}</Badge>}
                  <a
                    href={`/playbooks/${pb.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[var(--brand)] underline"
                  >
                    {t.viewOnSite}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlaybook(pb);
                      setNewPlaybook(false);
                      setPlaybookSlug(pb.slug);
                      setPlaybookMessage("");
                    }}
                    className="text-sm text-[var(--brand)]"
                  >
                    {t.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePlaybook(pb.id)}
                    className="text-sm text-red-600"
                  >
                    {t.delete}
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "categories" && (
        <div className="mt-6 space-y-4">
          <button
            type="button"
            onClick={() => {
              setShowNewCategory(true);
              setEditingCategory(null);
              setCategoryError("");
            }}
            className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white"
          >
            {t.newCategory}
          </button>

          {categoryError && (
            <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
              {categoryError}
            </p>
          )}

          {(showNewCategory || editingCategory) && (
            <Card>
              <h3 className="font-semibold">
                {editingCategory ? t.editCategory : t.newCategory}
              </h3>
              <form
                onSubmit={(e) => saveCategory(e, editingCategory?.id)}
                className="mt-4 space-y-3"
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <input
                      name="slug"
                      placeholder={t.categorySlug}
                      defaultValue={editingCategory?.slug}
                      required
                      disabled={Boolean(editingCategory)}
                      className="w-full rounded border px-3 py-2 text-sm disabled:bg-[var(--background)]"
                    />
                    <p className="mt-1 text-xs text-[var(--muted)]">{t.categorySlugHint}</p>
                  </div>
                  <input
                    name="sortOrder"
                    type="number"
                    placeholder={t.categorySortOrder}
                    defaultValue={editingCategory?.sortOrder ?? 0}
                    className="rounded border px-3 py-2 text-sm"
                  />
                  <input
                    name="name"
                    placeholder={t.categoryName}
                    defaultValue={editingCategory?.name}
                    required
                    className="rounded border px-3 py-2 text-sm"
                  />
                  <input
                    name="nameEn"
                    placeholder={t.categoryNameEn}
                    defaultValue={editingCategory?.nameEn}
                    required
                    className="rounded border px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    name="isActive"
                    type="checkbox"
                    defaultChecked={editingCategory?.isActive ?? true}
                  />
                  {t.categoryActive}
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white"
                  >
                    {t.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCategory(false);
                      setEditingCategory(null);
                      setCategoryError("");
                    }}
                    className="rounded-lg border px-4 py-2 text-sm"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            </Card>
          )}

          {categories.length === 0 ? (
            <p className="text-[var(--muted)]">{t.noCategories}</p>
          ) : (
            categories.map((cat) => (
              <Card key={cat.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {categoryDisplayName(locale, cat)}
                      {!cat.isActive && (
                        <span className="ml-2">
                          <Badge variant="warning">{t.inactive}</Badge>
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-[var(--muted)]">
                      {cat.slug} · {cat._count.services} {t.tabServices.toLowerCase()} ·{" "}
                      {cat._count.playbooks} {t.tabPlaybooks.toLowerCase()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(cat);
                        setShowNewCategory(false);
                        setCategoryError("");
                      }}
                      className="text-sm text-[var(--brand)]"
                    >
                      {t.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCategoryActive(cat.id, !cat.isActive)}
                      className="text-sm text-[var(--muted)]"
                    >
                      {cat.isActive ? t.deactivate : t.activate}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory(cat)}
                      className="text-sm text-red-600"
                    >
                      {t.delete}
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "services" && (
        <div className="mt-6 space-y-4">
          <button
            type="button"
            onClick={() => {
              setShowNewService(true);
              setEditingService(null);
              setServiceError("");
            }}
            className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white hover:bg-[var(--brand-dark)]"
          >
            {t.newService}
          </button>

          {serviceError && (
            <p className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
              {serviceError}
            </p>
          )}

          {(showNewService || editingService) && (
            <Card>
              <h3 className="font-semibold">
                {editingService ? t.editService : t.newService}
              </h3>
              <form
                onSubmit={(e) => saveService(e, editingService?.id)}
                className="mt-4 space-y-3"
              >
                {!editingService && (
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      {t.selectSpecialist}
                    </label>
                    <select
                      name="specialistId"
                      required
                      className="w-full rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                    >
                      <option value="">{t.selectSpecialist}</option>
                      {serviceSpecialists.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.user.name} ({sp.user.email})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid gap-3 md:grid-cols-2">
                  <input
                    name="title"
                    placeholder={t.titlePt}
                    defaultValue={editingService?.title}
                    required
                    className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                  />
                  <input
                    name="titleEn"
                    placeholder={t.titleEn}
                    defaultValue={editingService?.titleEn}
                    required
                    className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                  />
                </div>
                <textarea
                  name="description"
                  placeholder={t.descPt}
                  defaultValue={editingService?.description}
                  required
                  rows={2}
                  className="w-full rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                />
                <textarea
                  name="descriptionEn"
                  placeholder={t.descEn}
                  defaultValue={editingService?.descriptionEn}
                  required
                  rows={2}
                  className="w-full rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                />
                <div className="grid gap-3 md:grid-cols-3">
                  <select
                    name="categoryId"
                    defaultValue={editingService?.categoryId ?? categories[0]?.id}
                    required
                    className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryDisplayName(locale, c)}
                      </option>
                    ))}
                  </select>
                  <MaskedInput
                    mask="brl"
                    name="priceCents"
                    required
                    defaultValue={editingService?.priceCents ?? 8000}
                    placeholder={t.price}
                    className="w-full rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                  />
                  <input
                    name="durationMin"
                    type="number"
                    min={15}
                    required
                    defaultValue={editingService?.durationMin ?? 60}
                    placeholder={t.duration}
                    className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white"
                  >
                    {t.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewService(false);
                      setEditingService(null);
                      setServiceError("");
                    }}
                    className="rounded-lg border border-[var(--line)] px-4 py-2 text-sm"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            </Card>
          )}

          {services.length === 0 ? (
            <p className="text-[var(--muted)]">{t.noServices}</p>
          ) : (
            services.map((svc) => (
              <Card key={svc.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {svc.title}
                      {!svc.isActive && (
                        <span className="ml-2">
                          <Badge variant="warning">{t.inactive}</Badge>
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-[var(--muted)]">
                      {svc.specialist.user.name} ·{" "}
                      {categoryDisplayName(locale, svc.category)} ·{" "}
                      {formatBRL(svc.priceCents, locale)} · {svc.durationMin} min ·{" "}
                      {svc._count.bookings} {t.bookings.toLowerCase()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingService(svc);
                        setShowNewService(false);
                        setServiceError("");
                      }}
                      className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm text-[var(--brand-dark)]"
                    >
                      {t.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteServiceTarget(svc)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600"
                    >
                      {t.delete}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleService(svc.id, !svc.isActive)}
                      className={`rounded-lg px-3 py-1.5 text-sm ${
                        svc.isActive
                          ? "border border-red-200 text-red-600"
                          : "bg-[var(--brand)] text-white"
                      }`}
                    >
                      {svc.isActive ? t.deactivate : t.activate}
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "reports" && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              value={reportFilters.dateFrom}
              onChange={(e) =>
                setReportFilters((f) => ({ ...f, dateFrom: e.target.value }))
              }
              className="rounded border px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={reportFilters.dateTo}
              onChange={(e) =>
                setReportFilters((f) => ({ ...f, dateTo: e.target.value }))
              }
              className="rounded border px-3 py-2 text-sm"
            />
            <input
              placeholder={t.cityFilter}
              value={reportFilters.city}
              onChange={(e) =>
                setReportFilters((f) => ({ ...f, city: e.target.value }))
              }
              className="rounded border px-3 py-2 text-sm"
            />
            <select
              value={reportFilters.category}
              onChange={(e) =>
                setReportFilters((f) => ({ ...f, category: e.target.value }))
              }
              className="rounded border px-3 py-2 text-sm"
            >
              <option value="">{t.allCategories}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {categoryDisplayName(locale, c)}
                </option>
              ))}
            </select>
            <button
              onClick={loadReports}
              className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm text-white"
            >
              {t.applyFilters}
            </button>
          </div>

          {report && (
            <>
              <dl className="gt-ops-strip">
                {[
                  { label: t.totalBookings, value: report.summary.totalBookings },
                  { label: t.completed, value: report.summary.completedBookings },
                  { label: t.cancelled, value: report.summary.cancelledBookings },
                  { label: t.openDisputes, value: report.summary.openDisputes },
                  {
                    label: t.revenue,
                    value: formatBRL(report.summary.revenueCents, locale),
                  },
                  {
                    label: t.platformFee,
                    value: formatBRL(report.summary.platformFeeCents, locale),
                  },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="text-sm text-[var(--muted)]">{item.label}</dt>
                    <dd className="mt-1 text-lg font-bold">{item.value}</dd>
                  </div>
                ))}
              </dl>

              <ReportsCharts
                data={{
                  byStatus: report.byStatus,
                  categoryBreakdown: report.categoryBreakdown,
                  cityBreakdown: report.cityBreakdown,
                }}
                labels={{
                  chartByStatus: t.chartByStatus,
                  chartByCategory: t.chartByCategory,
                  chartByCity: t.chartByCity,
                  chartCount: t.chartCount,
                  chartRevenue: t.chartRevenue,
                  noChartData: t.noChartData,
                }}
                formatCategoryLabel={(slug) => {
                  const cat = categories.find((c) => c.slug === slug);
                  return cat ? categoryDisplayName(locale, cat) : slug;
                }}
              />
            </>
          )}
        </div>
      )}

      {tab === "payouts" && (
        <div className="mt-6 space-y-6">
          {pendingPayouts.length > 0 && (
            <section>
              <h3 className="font-semibold">{t.pendingPayouts}</h3>
              <div className="mt-3 space-y-2">
                {pendingPayouts.map((p) => (
                  <Card key={p.bookingId} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{p.serviceTitle}</p>
                        <p className="text-sm text-[var(--muted)]">
                          {p.specialistName} · {formatBRL(p.payoutCents, locale)} (80%)
                        </p>
                      </div>
                      <button
                        onClick={() => createPayout(p.bookingId)}
                        className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-sm text-white"
                      >
                        {t.createPayout}
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          <section>
            <h3 className="font-semibold">{t.payoutHistory}</h3>
            <div className="mt-3 space-y-2">
              {payouts.length === 0 ? (
                <p className="text-[var(--muted)]">{t.noPayouts}</p>
              ) : (
                payouts.map((p) => (
                  <Card key={p.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">
                          {p.specialist.user.name} — {formatBRL(p.amountCents, locale)}
                        </p>
                        <p className="text-sm text-[var(--muted)]">
                          {p.booking?.service.title ?? p.packageBooking?.package.title ?? t.manualPayout}
                        </p>
                        <p className="text-sm text-[var(--muted)]">
                          {t.payoutAvailableAt}:{" "}
                          {p.eligibleAt
                            ? new Date(p.eligibleAt).toLocaleString(locale === "pt" ? "pt-BR" : "en-US", {
                                timeZone: "America/Sao_Paulo",
                                dateStyle: "medium",
                                timeStyle: "short",
                              })
                            : "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={p.status} />
                        {p.status === "PENDING" && (
                          <button
                            onClick={() => markPayoutPaid(p.id)}
                            className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-sm text-white"
                          >
                            {t.markPaid}
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === "audit" && (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-[var(--muted)]">{t.audit.help}</p>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={auditFilter}
              onChange={(e) =>
                setAuditFilter(e.target.value as "all" | AuditCategoryFilter)
              }
              className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--ink)]"
            >
              <option value="all">{t.audit.filterAll}</option>
              {AUDIT_FILTER_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {
                    {
                      payouts: t.audit.filterPayouts,
                      bookings: t.audit.filterBookings,
                      specialists: t.audit.filterSpecialists,
                      services: t.audit.filterServices,
                      playbooks: t.audit.filterPlaybooks,
                      users: t.audit.filterUsers,
                    }[category]
                  }
                </option>
              ))}
            </select>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-[var(--muted)]">{t.noAuditLogs}</p>
          ) : (
            (() => {
              const filtered =
                auditFilter === "all"
                  ? auditLogs
                  : auditLogs.filter(
                      (log) => getAuditCategory(log.action) === auditFilter,
                    );

              if (filtered.length === 0) {
                return <p className="text-[var(--muted)]">{t.noAuditLogs}</p>;
              }

              const groups = groupAuditLogsByDate(filtered, locale, {
                today: t.audit.dateToday,
                yesterday: t.audit.dateYesterday,
              });

              return groups.map((group) => (
                <section key={group.label} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {group.label}
                  </h3>
                  <div className="space-y-2">
                    {group.logs.map((log) => {
                      const display = formatAuditLog(log, locale, t.audit);
                      const style = getAuditCategoryStyle(display.category);

                      return (
                        <div
                          key={log.id}
                          className="flex gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-3 shadow-sm"
                        >
                          <div
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${style.bg} ${style.text}`}
                            aria-hidden
                          >
                            {style.symbol}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium text-[var(--ink)]">
                                    {display.title}
                                  </p>
                                  <Badge variant={display.badgeVariant}>
                                    {
                                      {
                                        payouts: t.audit.filterPayouts,
                                        bookings: t.audit.filterBookings,
                                        specialists: t.audit.filterSpecialists,
                                        services: t.audit.filterServices,
                                        playbooks: t.audit.filterPlaybooks,
                                        users: t.audit.filterUsers,
                                      }[display.category]
                                    }
                                  </Badge>
                                </div>
                                <p className="mt-0.5 text-sm text-[var(--muted)]">
                                  {display.summary}
                                </p>
                              </div>
                              <time
                                dateTime={log.createdAt}
                                className="shrink-0 text-xs text-[var(--muted)]"
                                title={new Date(log.createdAt).toLocaleString(
                                  locale === "pt" ? "pt-BR" : "en-US",
                                )}
                              >
                                {formatAuditTimestamp(log.createdAt, locale)}
                              </time>
                            </div>
                            <p className="mt-1.5 text-xs text-[var(--muted)]">
                              {t.by} {log.admin.name}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ));
            })()
          )}
        </div>
      )}

      <ConfirmDialog
        open={bookingDialog?.type === "cancel"}
        title={t.confirmCancelTitle}
        description={t.confirmCancelDesc}
        confirmLabel={t.confirm}
        cancelLabel={t.goBack}
        confirmVariant="danger"
        onConfirm={confirmBookingDialog}
        onCancel={closeBookingDialog}
      >
        {bookingDialog?.type === "cancel" && (
          <p className="mt-2 text-sm font-medium text-[var(--ink)]">
            {bookingDialog.serviceTitle}
          </p>
        )}
        {actionError && (
          <p className="mt-2 text-sm text-red-600">{actionError}</p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={bookingDialog?.type === "open-dispute"}
        title={t.openDisputeTitle}
        description={t.disputeHelp}
        confirmLabel={t.openDispute}
        cancelLabel={t.goBack}
        onConfirm={confirmBookingDialog}
        onCancel={closeBookingDialog}
      >
        <label className="block text-sm font-medium text-[var(--ink)]">
          {t.disputeNotes}
          <textarea
            value={disputeNotesInput}
            onChange={(e) => {
              setDisputeNotesInput(e.target.value);
              setActionError("");
            }}
            rows={4}
            placeholder={t.disputeNotesPlaceholder}
            className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
          />
        </label>
        {actionError && (
          <p className="mt-2 text-sm text-red-600">{actionError}</p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={bookingDialog?.type === "resolve-dispute"}
        title={t.confirmResolveTitle}
        description={t.confirmResolveDesc}
        confirmLabel={t.resolveDispute}
        cancelLabel={t.goBack}
        onConfirm={confirmBookingDialog}
        onCancel={closeBookingDialog}
      />

      <ConfirmDialog
        open={deleteServiceTarget !== null}
        title={t.delete}
        description={t.deleteServiceConfirm}
        confirmLabel={t.delete}
        cancelLabel={t.goBack}
        confirmVariant="danger"
        onConfirm={confirmDeleteService}
        onCancel={() => setDeleteServiceTarget(null)}
      >
        {deleteServiceTarget && (
          <p className="mt-2 text-sm font-medium text-[var(--ink)]">
            {deleteServiceTarget.title}
          </p>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={specialistDecision !== null}
        title={
          specialistDecision?.status === "APPROVED"
            ? locale === "pt"
              ? "Aprovar especialista?"
              : "Approve specialist?"
            : locale === "pt"
              ? "Rejeitar especialista?"
              : "Reject specialist?"
        }
        description={
          specialistDecision
            ? `${specialistDecision.name}. ${
                specialistDecision.status === "APPROVED"
                  ? locale === "pt"
                    ? "O perfil poderá aparecer no catálogo se documento e vídeo estiverem verificados."
                    : "The profile can appear in the catalog if the document and video are verified."
                  : locale === "pt"
                    ? "O especialista não poderá receber reservas públicas."
                    : "The specialist will not be able to receive public bookings."
              }`
            : undefined
        }
        confirmLabel={specialistDecision?.status === "APPROVED" ? t.approve : t.reject}
        cancelLabel={t.goBack}
        confirmVariant={specialistDecision?.status === "REJECTED" ? "danger" : "primary"}
        onConfirm={() => {
          if (!specialistDecision) return;
          void updateSpecialistStatus(specialistDecision.id, specialistDecision.status);
          setSpecialistDecision(null);
        }}
        onCancel={() => setSpecialistDecision(null)}
      />
      <ConfirmDialog
        open={refundTarget !== null}
        title={locale === "pt" ? "Reembolsar esta reserva?" : "Refund this booking?"}
        description={
          refundTarget
            ? `${refundTarget.title}. ${
                locale === "pt"
                  ? "O pagamento volta conforme a política publicada e o repasse pendente é retido."
                  : "Payment returns according to the published policy and any pending payout is held."
              }`
            : undefined
        }
        confirmLabel={locale === "pt" ? "Reembolsar" : "Refund"}
        cancelLabel={t.goBack}
        confirmVariant="danger"
        onConfirm={() => {
          if (!refundTarget) return;
          void fetch("/api/admin/refunds", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bookingId: refundTarget.id }),
          }).then(() => {
            setRefundTarget(null);
            loadBookings();
          });
        }}
        onCancel={() => setRefundTarget(null)}
      />
    </div>
  );
}
