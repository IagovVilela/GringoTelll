"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { categoryLabel } from "@/lib/i18n";
import { MaskedInput } from "@/components/MaskedInput";
import { parseBRLInputToCents } from "@/lib/format-input";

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
  const router = useRouter();
  const { locale, strings } = useLocale();
  const s = strings.specialist;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"id" | "video" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const idInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/specialist/profile")
      .then((r) => {
        if (r.status === 401) {
          router.push("/login");
          return null;
        }
        return r.json();
      })
      .then((data) => {
        // Stay on loading while redirecting after 401
        if (!data) return;
        setProfile(data.profile);
        setLoading(false);
      });
  }, [router]);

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
    setMessage(s.uploadSuccess);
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
        category: form.get("category"),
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
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-slate-500">
        {s.loading}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">{s.title}</h1>
      <p className="mt-2 text-slate-600">{s.subtitle}</p>

      {profile && (
        <p className="mt-2 text-sm">
          {s.status}:{" "}
          <span
            className={
              profile.verificationStatus === "APPROVED"
                ? "font-medium text-emerald-600"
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
        <p className="mt-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <form
        onSubmit={saveVerification}
        className="mt-8 space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-6"
      >
        <h2 className="font-semibold">{s.verification}</h2>
        <p className="text-sm text-slate-600">{s.verificationDesc}</p>

        {profile?.verificationStatus === "PENDING" && (
          <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
            {s.verificationPendingBanner}
          </p>
        )}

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
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">{s.idDocument}</label>
          <p className="mb-2 text-xs text-slate-500">{s.idDocumentHint}</p>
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
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
            >
              {uploading === "id" ? s.uploading : s.uploadId}
            </button>
            {profile?.idDocumentUrl && (
              <a
                href={profile.idDocumentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-emerald-600 underline"
              >
                {s.viewUploaded}
              </a>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">{s.videoIntro}</label>
          <p className="mb-2 text-xs text-slate-500">{s.videoIntroHint}</p>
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
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
            >
              {uploading === "video" ? s.uploading : s.uploadVideo}
            </button>
            {profile?.videoIntroUrl && (
              <a
                href={profile.videoIntroUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-emerald-600 underline"
              >
                {s.viewUploaded}
              </a>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-emerald-600 px-6 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {s.saveVerification}
        </button>
      </form>

      <form
        onSubmit={saveProfile}
        className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6"
      >
        <h2 className="font-semibold">{s.yourProfile}</h2>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.bio}</label>
          <textarea
            name="bio"
            required
            rows={4}
            defaultValue={profile?.bio}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.languages}</label>
          <input
            name="languages"
            required
            defaultValue={profile?.languages}
            placeholder={s.languagesPlaceholder}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{s.categories}</label>
          <select
            name="categories"
            defaultValue={profile?.categories ?? "HEALTH"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="HEALTH">{categoryLabel(locale, "HEALTH")}</option>
            <option value="BUREAUCRACY">
              {categoryLabel(locale, "BUREAUCRACY")}
            </option>
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-emerald-600 px-6 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {s.saveProfile}
        </button>
      </form>

      {profile?.services && profile.services.length > 0 && (
        <div className="mt-8">
          <h2 className="font-semibold">{s.yourServices}</h2>
          <ul className="mt-4 space-y-2">
            {profile.services.map((svc) => (
              <li
                key={svc.id}
                className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                {svc.titleEn} — R$ {(svc.priceCents / 100).toFixed(0)}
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
        className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-white p-6"
      >
        <h2 className="font-semibold">{s.addService}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <input
            name="title"
            required
            placeholder={s.titlePt}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            name="titleEn"
            required
            placeholder={s.titleEn}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <textarea
          name="description"
          required
          rows={2}
          placeholder={s.descPt}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        />
        <textarea
          name="descriptionEn"
          required
          rows={2}
          placeholder={s.descEn}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        />
        <div className="grid gap-4 md:grid-cols-3">
          <select
            name="category"
            className="rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="HEALTH">{categoryLabel(locale, "HEALTH")}</option>
            <option value="BUREAUCRACY">
              {categoryLabel(locale, "BUREAUCRACY")}
            </option>
          </select>
          <MaskedInput
            mask="brl"
            name="priceCents"
            required
            placeholder={s.price}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            name="durationMin"
            type="number"
            required
            min={15}
            placeholder={s.duration}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-emerald-600 px-6 py-2 text-white hover:bg-emerald-700"
        >
          {s.addService}
        </button>
      </form>

      <div className="mt-6">
        <a href="/bookings" className="text-sm text-emerald-600 hover:underline">
          {s.viewBookings} →
        </a>
      </div>
    </div>
  );
}
