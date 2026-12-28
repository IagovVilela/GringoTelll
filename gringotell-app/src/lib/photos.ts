export type Photo = { src: string; altEn: string; altPt: string };

/**
 * Slots for real photos on the service tiles. Put the file in `public/photos/` and fill the slot, e.g.
 *   cpf: { src: "/photos/cpf.jpg", altEn: "...", altPt: "..." }
 * A null slot renders nothing, so the layout never shows an empty box.
 * Use only owned or licensed photos. Specialist photos come from `SpecialistProfile.photoUrl`.
 * Generated brand media lives in `media.ts`.
 */
export const PHOTOS: Record<"cpf" | "bank" | "health" | "housing", Photo | null> = {
  /** Horizontal 16:9, at least 1200px wide. */
  cpf: null,
  bank: null,
  health: null,
  housing: null,
};
