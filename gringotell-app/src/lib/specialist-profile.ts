import { verificationSelect } from "@/lib/verification";

type SpecialistProfilePayload = {
  id: string;
  idDocumentPath: string | null;
  idDocumentUrl: string | null;
};

export const bookableSpecialistSelect = {
  id: true,
  bio: true,
  languages: true,
  neighborhoods: true,
  photoUrl: true,
  ratingAvg: true,
  ratingCount: true,
  user: { select: { name: true } },
  availabilityRules: { select: { id: true } },
  categoryApprovals: true,
  ...verificationSelect,
} as const;

export function sanitizeSpecialistProfile<T extends SpecialistProfilePayload>(profile: T) {
  const { idDocumentPath, idDocumentUrl, ...rest } = profile;
  return {
    ...rest,
    idDocumentUrl: idDocumentPath
      ? `/api/specialist/verification/document?specialistId=${profile.id}`
      : idDocumentUrl?.startsWith("/uploads/") || idDocumentUrl?.startsWith("/demo/")
        ? null
        : idDocumentUrl,
  };
}

export function omitPrivateSpecialistFields<T extends object>(profile: T) {
  const copy = { ...profile } as T & {
    idDocumentPath?: unknown;
    idDocumentUrl?: unknown;
  };
  delete copy.idDocumentPath;
  delete copy.idDocumentUrl;
  return copy;
}

export function publicSpecialistView<T extends SpecialistProfilePayload>(profile: T) {
  return omitPrivateSpecialistFields(sanitizeSpecialistProfile(profile));
}
