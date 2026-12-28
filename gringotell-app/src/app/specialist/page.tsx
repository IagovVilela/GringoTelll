"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/LocaleProvider";
import { categoryDisplayName } from "@/lib/i18n";
import { MaskedInput } from "@/components/MaskedInput";
import { MediaPreviewModal, type MediaHint } from "@/components/ui";
import { parseBRLInputToCents } from "@/lib/format-input";
import { AvailabilityEditor } from "@/components/AvailabilityEditor";
import { LoadingRoute } from "@/components/route/LoadingRoute";
import { formatBRL } from "@/lib/config";
import { formatDateTime } from "@/lib/format";

type Category = {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
};

type Profile = {
  id: string;
  bio: string;
  languages: string;
  categories: string;
  verificationStatus: string;
  idDocumentUrl: string | null;
  videoIntroUrl: string | null;
  user?: { phone: string | null; email: string; name: string };
  services: {
    id: string;
    title: string;
    titleEn: string;
    priceCents: number;
    isActive: boolean;
  }[];
};

function verificationStatusLabel(
  status: string,
  labels: { statusApproved: string; statusRejected: string; statusPending: string },
) {
  if (status === "APPROVED") return labels.statusApproved;
  if (status === "REJECTED") return labels.statusRejected;
  return labels.statusPending;
}

export default function SpecialistDashboard() {
  const { locale, strings } = useLocale();
  const s = strings.specialist;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"id" | "video" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [lastUploaded, setLastUploaded] = useState<{
    type: "id" | "video";
    fileName: string;
  } | null>(null);
  const [todayBookings, setTodayBookings] = useState<
    { id: string; scheduledAt: string; status: string; service: { title: string; titleEn: string }; client: { name: string } }[]
  >([]);
  const [earnings, setEarnings] = useState<
    {
      id: string;
      amountCents: number;
      status: string;
      eligibleAt: string | null;
      paidAt: string | null;
      heldReason: string | null;
      title: string | null;
      titleEn: string | null;
      totalCents: number;
      platformFeeCents: number;
    }[]
  >([]);
  const [mediaPreview, setMediaPreview] = useState<{
    url: string;
    title: string;
    hint: MediaHint;
  } | null>(null);
  const idInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/specialist/profile").then((r) => {
        if (r.status === 401 || r.status === 403) return null;
        return r.json();
      }),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/bookings").then((r) => (r.ok ? r.json() : { bookings: [] })),
      fetch("/api/specialist/earnings").then((r) => (r.ok ? r.json() : { payouts: [] })),
    ]).then(([profileData, categoriesData, bookingsData, earningsData]) => {
      if (!profileData) {
        setError(locale === "pt" ? "Não foi possível carregar o painel." : "Could not load the dashboard.");
        setLoading(false);
        return;
      }
      setProfile(profileData.profile);
      if (categoriesData?.categories) setCategories(categoriesData.categories);
      setTodayBookings(bookingsData.bookings ?? []);
      setEarnings(earningsData.payouts ?? []);
      setLoading(false);
    });
  }, [locale]);

  const verificationComplete =
    Boolean(profile?.idDocumentUrl) && Boolean(profile?.videoIntroUrl);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(e.currentTarget);

    const res = await fetch("/api/specialist/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bio: form.get("bio"),
        languages: form.get("languages"),
        categories: form.get("categories"),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? s.uploadError);
      setSaving(false);
      return;
    }

    setProfile(data.profile);
    setSaving(false);
    setMessage(s.profileSaved);
  }

  async function saveVerification(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(e.currentTarget);

    const res = await fetch("/api/specialist/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        section: "verification",
        phone: form.get("phone"),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? s.uploadError);
      setSaving(false);
      return;
    }

    setProfile(data.profile);
    setSaving(false);
    setMessage(s.verificationSaved);
  }

  async function uploadFile(file: File, type: "id" | "video") {
    setUploading(type);
    setError("");
    setMessage("");

    const idMimes = ["image/jpeg", "image/png", "application/pdf"];
    const videoMimes = ["video/mp4", "video/webm"];
    const maxId = 10 * 1024 * 1024;
    const maxVideo = 50 * 1024 * 1024;

    if (type === "id") {
      if (!idMimes.includes(file.type)) {
        setUploading(null);
        setError(s.uploadErrorTypeId);
        return;
      }
      if (file.size > maxId) {
        setUploading(null);
        setError(s.uploadErrorSizeId);
        return;
      }
    } else {
      if (!videoMimes.includes(file.type)) {
        setUploading(null);
        setError(s.uploadErrorTypeVideo);
        return;
      }
      if (file.size > maxVideo) {
        setUploading(null);
        setError(s.uploadErrorSizeVideo);
        return;
      }
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);

    const res = await fetch("/api/specialist/verification/upload", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    setUploading(null);

    if (!res.ok) {
      setError(data.error ?? s.uploadError);
      return;
    }

    setProfile(data.profile);
    setLastUploaded({ type, fileName: file.name });
    setMessage(type === "id" ? s.uploadSuccessId : s.uploadSuccessVideo);
  }

  async function addService(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!verificationComplete) {
      setError(s.serviceWarning);
      return;
    }

    const form = new FormData(e.currentTarget);

    await fetch("/api/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        titleEn: form.get("titleEn"),
        description: form.get("description"),
        descriptionEn: form.get("descriptionEn"),
        categoryId: form.get("categoryId"),
        priceCents: parseBRLInputToCents(form.get("priceCents") as string),
        durationMin: Number(form.get("durationMin")),
      }),
    });

    const res = await fetch("/api/specialist/profile");
    const data = await res.json();
    setProfile(data.profile);
    (e.target as HTMLFormElement).reset();
    setMessage(s.serviceAdded);
  }

  if (loading) {
    return (
      <LoadingRoute
        className="gt-container min-h-[40vh]"
        label={locale === "pt" ? "Carregando seu painel" : "Loading your dashboard"}
      />
    );
  }

  return (
    <div className="gt-ops gt-container max-w-3xl py-12">
      <h1 className="gt-h1">{s.title}</h1>
      <p className="mt-2 text-[var(--muted)]">{s.subtitle}</p>
      <nav className="mt-4 flex flex-wrap gap-2" aria-label={locale === "pt" ? "Áreas do especialista" : "Specialist areas"}>
        <a href="#today" className="gt-chip">{locale === "pt" ? "Hoje" : "Today"}</a>
        <a href="#agenda" className="gt-chip">{locale === "pt" ? "Agenda" : "Schedule"}</a>
        <a href="#services" className="gt-chip">{locale === "pt" ? "Serviços" : "Services"}</a>
        <a href="#verification" className="gt-chip">{locale === "pt" ? "Verificação" : "Verification"}</a>
        <a href="#earnings" className="gt-chip">{locale === "pt" ? "Ganhos" : "Earnings"}</a>
        <Link href="/bookings" className="gt-chip">{locale === "pt" ? "Reservas" : "Bookings"}</Link>
      </nav>
      <section id="today" className="mt-8">
        <h2 className="gt-h3">{locale === "pt" ? "Hoje" : "Today"}</h2>
        {todayBookings.filter((booking) => booking.status !== "CANCELLED" && booking.status !== "COMPLETED").length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            {locale === "pt" ? "Nenhum atendimento pendente." : "No upcoming appointments."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {todayBookings
              .filter((booking) => booking.status !== "CANCELLED" && booking.status !== "COMPLETED")
              .slice(0, 5)
              .map((booking) => (
                <li key={booking.id} className="rounded-lg border border-[var(--line)] bg-white px-4 py-3 text-sm">
                  <a href={`/bookings/${booking.id}`} className="font-semibold text-[var(--brand)]">
                    {locale === "pt" ? booking.service.title : booking.service.titleEn}
                  </a>
                  <p className="text-[var(--muted)]">
                    {booking.client.name} · {formatDateTime(booking.scheduledAt, locale)}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </section>
      {profile?.verificationStatus !== "APPROVED" && (
        <p className="mt-4 rounded-lg bg-[var(--warning-soft)] px-4 py-3 text-sm">
          {locale === "pt"
            ? "Seu perfil ainda não está aprovado. O catálogo e as reservas públicas ficam bloqueados até a verificação."
            : "Your profile is not approved yet. The public catalog and bookings stay blocked until verification."}
        </p>
      )}

      {profile && (
        <p className="mt-2 text-sm">
          {s.status}:{" "}
          <span
            className={
              profile.verificationStatus === "APPROVED"
                ? "font-medium text-[var(--brand)]"
                : profile.verificationStatus === "REJECTED"
                  ? "font-medium text-red-600"
                  : "font-medium text-amber-600"
            }
          >
            {verificationStatusLabel(profile.verificationStatus, s)}
          </span>
        </p>
      )}

      {message && (
        <p className="mt-4 rounded-lg bg-[var(--brand-soft)] px-4 py-2 text-sm text-[var(--brand-dark)]">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <form
        id="verification"
        onSubmit={saveVerification}
        className="mt-8 space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-6"
      >
        <h2 className="font-semibold">{s.verification}</h2>
        <p className="text-sm text-[var(--muted)]">{s.verificationDesc}</p>

        {profile?.verificationStatus === "PENDING" && (
          <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
            {s.verificationPendingBanner}
          </p>
        )}

        <div className="rounded-lg border border-[var(--line)] bg-white/80 px-4 py-3">
          <p className="text-sm font-medium text-[var(--ink)]">{s.verificationChecklist}</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li className={profile?.idDocumentUrl ? "text-[var(--brand-dark)]" : "text-[var(--muted)]"}>
              {profile?.idDocumentUrl ? "✓" : "○"} {s.idDocument} —{" "}
              {profile?.idDocumentUrl ? (
                <button
                  type="button"
                  onClick={() =>
                    setMediaPreview({
                      url: profile.idDocumentUrl!,
                      title: s.idDocument,
                      hint: "document",
                    })
                  }
                  className="underline"
                >
                  {s.uploadedOk}
                </button>
              ) : (
                s.uploadedMissing
              )}
            </li>
            <li className={profile?.videoIntroUrl ? "text-[var(--brand-dark)]" : "text-[var(--muted)]"}>
              {profile?.videoIntroUrl ? "✓" : "○"} {s.videoIntro} —{" "}
              {profile?.videoIntroUrl ? (
                <button
                  type="button"
                  onClick={() =>
                    setMediaPreview({
                      url: profile.videoIntroUrl!,
                      title: s.videoIntro,
                      hint: "video",
                    })
                  }
                  className="underline"
                >
                  {s.uploadedOk}
                </button>
              ) : (
                s.uploadedMissing
              )}
            </li>
          </ul>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            {s.phoneWhatsApp}
          </label>
          <MaskedInput
            mask="phone"
            name="phone"
            required
            defaultValue={profile?.user?.phone ?? ""}
            placeholder={s.phonePlaceholder}
            className="w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
          />
        </div>

        <div
          className={`rounded-lg border p-4 ${
            profile?.idDocumentUrl
              ? "border-[var(--brand)] bg-[var(--brand-soft)]"
              : "border-[var(--line)] bg-white/50"
          }`}
        >
          <label className="mb-1 block text-sm font-medium">{s.idDocument}</label>
          <p className="mb-2 text-xs text-[var(--muted)]">{s.idDocumentHint}</p>
          <input
            ref={idInputRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadFile(file, "id");
              e.target.value = "";
            }}
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={uploading === "id"}
              onClick={() => idInputRef.current?.click()}
              className="rounded-lg border border-[var(--line)] bg-white px-4 py-2 text-sm hover:bg-[var(--background)] disabled:opacity-50"
            >
              {uploading === "id" ? s.uploading : s.uploadId}
            </button>
            {profile?.idDocumentUrl && (
              <span className="inline-flex items-center gap-2 text-sm text-[var(--brand-dark)]">
                <span className="font-medium">✓ {s.uploadedOk}</span>
                <button
                  type="button"
                  onClick={() =>
                    setMediaPreview({
                      url: profile.idDocumentUrl!,
                      title: s.idDocument,
                      hint: "document",
                    })
                  }
                  className="underline"
                >
                  {s.viewUploaded}
                </button>
              </span>
            )}
          </div>
          {lastUploaded?.type === "id" && (
            <p className="mt-2 text-xs text-[var(--brand-dark)]">{lastUploaded.fileName}</p>
          )}
        </div>

        <div
          className={`rounded-lg border p-4 ${
            profile?.videoIntroUrl
              ? "border-[var(--brand)] bg-[var(--brand-soft)]"
              : "border-[var(--line)] bg-white/50"
          }`}
        >
          <label className="mb-1 block text-sm font-medium">{s.videoIntro}</label>
          <p className="mb-2 text-xs text-[var(--muted)]">{s.videoIntroHint}</p>
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadFile(file, "video");
              e.target.value = "";
            }}
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={uploading === "video"}
              onClick={() => videoInputRef.current?.click()}
              className="rounded-lg border border-[var(--line)] bg-white px-4 py-2 text-sm hover:bg-[var(--background)] disabled:opacity-50"
            >
              {uploading === "video" ? s.uploading : s.uploadVideo}
            </button>
            {profile?.videoIntroUrl && (
              <span className="inline-flex items-center gap-2 text-sm text-[var(--brand-dark)]">
                <span className="font-medium">✓ {s.uploadedOk}</span>
                <button
                  type="button"
                  onClick={() =>
                    setMediaPreview({
                      url: profile.videoIntroUrl!,
                      title: s.videoIntro,
                      hint: "video",
                    })
                  }
                  className="underline"
                >
                  {s.viewUploaded}
                </button>
              </span>
            )}
          </div>
          {lastUploaded?.type === "video" && (
            <p className="mt-2 text-xs text-[var(--brand-dark)]">{lastUploaded.fileName}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[var(--brand)] px-6 py-2 text-white hover:bg-[var(--brand-dark)] disabled:opacity-50"
        >
          {s.saveVerification}
        </button>
      </form>

      <form
        onSubmit={saveProfile}
        className="mt-8 space-y-4 rounded-xl border border-[var(--line)] bg-white p-6"
      >
        <h2 className="font-semibold">{s.yourProfile}</h2>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.bio}</label>
          <textarea
            name="bio"
            required
            rows={4}
            defaultValue={profile?.bio}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.languages}</label>
          <input
            name="languages"
            required
            defaultValue={profile?.languages}
            placeholder={s.languagesPlaceholder}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.categories}</label>
          <select
            name="categories"
            defaultValue={profile?.categories ?? categories[0]?.slug}
            className="w-full rounded-lg border border-[var(--line)] px-3 py-2"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {categoryDisplayName(locale, cat)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[var(--brand)] px-6 py-2 text-white hover:bg-[var(--brand-dark)] disabled:opacity-50"
        >
          {s.saveProfile}
        </button>
      </form>

      {profile?.services && profile.services.length > 0 && (
        <div id="services" className="mt-8">
          <h2 className="font-semibold">{s.yourServices}</h2>
          <ul className="mt-4 space-y-2">
            {profile.services.map((svc) => (
              <li
                key={svc.id}
                className="rounded-lg border border-[var(--line)] bg-white px-4 py-3 text-sm"
              >
                {locale === "pt" ? svc.title : svc.titleEn} — {formatBRL(svc.priceCents, locale)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!verificationComplete && (
        <p className="mt-8 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {s.serviceWarning}
        </p>
      )}

      <form
        onSubmit={addService}
        className="mt-4 space-y-4 rounded-xl border border-[var(--line)] bg-white p-6"
      >
        <h2 className="font-semibold">{s.addService}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold">
            {s.titlePt}
            <input name="title" required className="gt-input mt-1" />
          </label>
          <label className="text-sm font-semibold">
            {s.titleEn}
            <input name="titleEn" required className="gt-input mt-1" />
          </label>
        </div>
        <label className="block text-sm font-semibold">
          {s.descPt}
          <textarea name="description" required rows={2} className="gt-textarea mt-1" />
        </label>
        <label className="block text-sm font-semibold">
          {s.descEn}
          <textarea name="descriptionEn" required rows={2} className="gt-textarea mt-1" />
        </label>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="text-sm font-semibold">
            {s.categories}
            <select name="categoryId" required className="gt-select mt-1">
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {categoryDisplayName(locale, cat)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold">
            {s.price}
            <MaskedInput mask="brl" name="priceCents" required className="gt-input mt-1" />
          </label>
          <label className="text-sm font-semibold">
            {s.duration}
            <input name="durationMin" type="number" required min={15} className="gt-input mt-1" />
          </label>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[var(--brand)] px-6 py-2 text-white hover:bg-[var(--brand-dark)]"
        >
          {s.addService}
        </button>
      </form>

      <div id="agenda">
        <AvailabilityEditor />
      </div>

      <section id="earnings" className="mt-8">
        <h2 className="gt-h3">{locale === "pt" ? "Ganhos" : "Earnings"}</h2>
        {earnings.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            {locale === "pt" ? "Nenhum repasse registrado ainda." : "No payouts recorded yet."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {earnings.map((payout) => (
              <li key={payout.id} className="rounded-lg border border-[var(--line)] bg-white px-4 py-3 text-sm">
                <p className="font-semibold">
                  {locale === "pt" ? payout.title : payout.titleEn} · {formatBRL(payout.amountCents, locale)}
                </p>
                <p className="text-[var(--muted)]">
                  {locale === "pt" ? "Total" : "Total"} {formatBRL(payout.totalCents, locale)}
                  {" · "}
                  {locale === "pt" ? "Taxa" : "Fee"} {formatBRL(payout.platformFeeCents, locale)}
                  {" · "}
                  {payout.status === "PAID"
                    ? locale === "pt"
                      ? "Repassado"
                      : "Paid out"
                    : payout.status === "PENDING"
                      ? locale === "pt"
                        ? "A receber"
                        : "Receivable"
                      : payout.status === "PROCESSING"
                        ? locale === "pt"
                          ? "Em processamento"
                          : "Processing"
                        : locale === "pt"
                          ? "Falhou"
                          : "Failed"}
                </p>
                {payout.eligibleAt && (
                  <p className="text-[var(--muted)]">
                    {locale === "pt" ? "Disponível em" : "Available on"} {formatDateTime(payout.eligibleAt, locale)}
                  </p>
                )}
                {payout.heldReason && (
                  <p className="text-[var(--warning)]">
                    {locale === "pt" ? "Retenção" : "Hold"}: {payout.heldReason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6">
        <Link href="/bookings" className="gt-link">
          {s.viewBookings} →
        </Link>
      </div>

      <MediaPreviewModal
        open={Boolean(mediaPreview)}
        url={mediaPreview?.url ?? ""}
        title={mediaPreview?.title ?? ""}
        closeLabel={s.closePreview}
        unavailableLabel={s.previewUnavailable}
        hint={mediaPreview?.hint}
        onClose={() => setMediaPreview(null)}
      />
    </div>
  );
}
