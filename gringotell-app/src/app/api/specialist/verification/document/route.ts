import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { readPrivateDocument } from "@/lib/storage";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Unauthorized", 401);

  const specialistId = request.nextUrl.searchParams.get("specialistId");
  if (!specialistId) return jsonError("specialistId required");

  const isOwner = user.role === "SPECIALIST" && user.specialistProfile?.id === specialistId;
  const isAdmin = user.role === "ADMIN";
  if (!isOwner && !isAdmin) return jsonError("Unauthorized", 401);

  const profile = await prisma.specialistProfile.findUnique({
    where: { id: specialistId },
    select: { id: true, idDocumentPath: true },
  });
  if (!profile?.idDocumentPath) return jsonError("Document not found", 404);

  await prisma.documentAccessLog.create({
    data: {
      actorId: user.id,
      specialistId,
      documentType: "id",
    },
  });

  const file = await readPrivateDocument(profile.idDocumentPath);
  const lower = profile.idDocumentPath.toLowerCase();
  const type = lower.endsWith(".pdf")
    ? "application/pdf"
    : lower.endsWith(".png")
      ? "image/png"
      : "image/jpeg";

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, no-store",
    },
  });
}
