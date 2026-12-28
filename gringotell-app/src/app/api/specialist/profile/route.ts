import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { parsePhoneBR } from "@/lib/format-input";
import {
  specialistProfileSchema,
  specialistVerificationSchema,
} from "@/lib/validations";
import { sanitizeSpecialistProfile } from "@/lib/specialist-profile";

const activeServices = {
  where: { isActive: true, catalogStatus: "ACTIVE" as const },
};

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }
  if (user.role !== "SPECIALIST") {
    return jsonError("Forbidden", 403);
  }
  if (!user.specialistProfile) {
    return jsonSuccess({ profile: null });
  }

  const profile = await prisma.specialistProfile.findUnique({
    where: { userId: user.id },
    include: {
      services: activeServices,
      user: { select: { phone: true, email: true, name: true } },
    },
  });

  if (!profile) return jsonSuccess({ profile: null });

  return jsonSuccess({
    profile: sanitizeSpecialistProfile(profile),
  });
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "SPECIALIST") {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json();
  const section = body.section as "profile" | "verification" | undefined;

  if (section === "verification") {
    const parsed = specialistVerificationSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
    }

    const { phone } = parsed.data;

    const [, profile] = await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { phone: parsePhoneBR(phone) },
      }),
      prisma.specialistProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          bio: "",
          languages: "",
          categories: "",
        },
        include: {
          services: activeServices,
          user: { select: { phone: true, email: true, name: true } },
        },
      }),
    ]);

    return jsonSuccess({
      profile: sanitizeSpecialistProfile(profile),
    });
  }

  const parsed = specialistProfileSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
  }

  const profile = await prisma.specialistProfile.upsert({
    where: { userId: user.id },
    update: parsed.data,
    create: {
      userId: user.id,
      ...parsed.data,
    },
    include: {
      services: activeServices,
      user: { select: { phone: true, email: true, name: true } },
    },
  });

  return jsonSuccess({
    profile: sanitizeSpecialistProfile(profile),
  });
}
