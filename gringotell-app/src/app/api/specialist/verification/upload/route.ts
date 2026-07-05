import { NextRequest } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";

const ID_MIMES = new Set(["image/jpeg", "image/png", "application/pdf"]);
const VIDEO_MIMES = new Set(["video/mp4", "video/webm"]);
const ID_MAX_BYTES = 10 * 1024 * 1024;
const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "application/pdf": ".pdf",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "SPECIALIST") {
    return jsonError("Unauthorized", 401);
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const type = formData.get("type");

  if (!(file instanceof File)) {
    return jsonError("File is required");
  }

  if (type !== "id" && type !== "video") {
    return jsonError('type must be "id" or "video"');
  }

  const allowedMimes = type === "id" ? ID_MIMES : VIDEO_MIMES;
  const maxSize = type === "id" ? ID_MAX_BYTES : VIDEO_MAX_BYTES;

  if (!allowedMimes.has(file.type)) {
    return jsonError("Invalid file type");
  }

  if (file.size > maxSize) {
    return jsonError("File too large");
  }

  const ext =
    EXT_BY_MIME[file.type] ??
    (path.extname(file.name).toLowerCase() || (type === "id" ? ".bin" : ".mp4"));
  const safeName = `${type}-${Date.now()}${ext}`;
  const userDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    "verification",
    user.id,
  );

  await mkdir(userDir, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(userDir, safeName), buffer);

  const publicPath = `/uploads/verification/${user.id}/${safeName}`;
  const updateField = type === "id" ? "idDocumentUrl" : "videoIntroUrl";

  const profile = await prisma.specialistProfile.upsert({
    where: { userId: user.id },
    update: { [updateField]: publicPath },
    create: {
      userId: user.id,
      bio: "",
      languages: "",
      categories: "",
      [updateField]: publicPath,
    },
    include: {
      services: true,
      user: { select: { phone: true, email: true, name: true } },
    },
  });

  return jsonSuccess({ profile, url: publicPath });
}
