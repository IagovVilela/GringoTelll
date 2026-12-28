"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { BookingStatus } from "@prisma/client";
import { useLocale } from "@/components/LocaleProvider";
import { ConfirmDialog } from "@/components/ui";

const STATUS_FLOW: Record<string, BookingStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
};

export function BookingStatusActions({
  bookingId,
  currentStatus,
  role,
}: {
  bookingId: string;
  currentStatus: string;
  role: string;
}) {
  const router = useRouter();
  const { strings } = useLocale();
  const s = strings.status;
  const options = STATUS_FLOW[currentStatus] ?? [];
  const [pendingCancel, setPendingCancel] = useState(false);

  if (role !== "SPECIALIST" && role !== "ADMIN") return null;
  if (options.length === 0) return null;

  async function updateStatus(status: BookingStatus) {
    await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    router.refresh();
  }

  function handleAction(status: BookingStatus) {
    if (status === "CANCELLED") {
      setPendingCancel(true);
      return;
    }
    void updateStatus(status);
  }

  const actionLabels: Record<BookingStatus, string> = {
    HOLDING: s.HOLDING,
    PENDING: s.PENDING,
    CONFIRMED: s.confirm,
    IN_PROGRESS: s.start,
    COMPLETED: s.complete,
    CANCELLED: s.cancel,
  };

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => handleAction(status)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              status === "CANCELLED"
                ? "border border-red-200 text-red-600 hover:bg-red-50"
                : "bg-[var(--brand)] text-white hover:bg-[var(--brand-dark)]"
            }`}
          >
            {actionLabels[status]}
          </button>
        ))}
      </div>

      <ConfirmDialog
        open={pendingCancel}
        title={s.confirmCancelTitle}
        description={s.confirmCancelDesc}
        confirmLabel={s.confirmCancel}
        cancelLabel={s.goBack}
        confirmVariant="danger"
        onConfirm={() => {
          setPendingCancel(false);
          void updateStatus("CANCELLED");
        }}
        onCancel={() => setPendingCancel(false)}
      />
    </>
  );
}
