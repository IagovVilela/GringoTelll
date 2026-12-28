import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

function verificationRoot() {
  return process.env.STORAGE_DIR
    ? path.join(/*turbopackIgnore: true*/ process.env.STORAGE_DIR, "verification")
    : path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "verification");
}

export function privateDocumentPath(userId: string, fileName: string): string {
  return path.join(verificationRoot(), userId, fileName);
}

export async function savePrivateDocument(
  userId: string,
  fileName: string,
  buffer: Buffer,
): Promise<string> {
  if (process.env.NODE_ENV === "production" && !process.env.STORAGE_DIR) {
    throw new Error("STORAGE_DIR must point to a persistent volume in production");
  }
  const dir = path.join(verificationRoot(), userId);
  await mkdir(dir, { recursive: true });
  const fullPath = path.join(dir, fileName);
  await writeFile(fullPath, buffer);
  return `storage/verification/${userId}/${fileName}`;
}

export async function readPrivateDocument(relativePath: string): Promise<Buffer | null> {
  const normalized = relativePath.replaceAll("\\", "/");
  if (!normalized.startsWith("storage/verification/")) {
    throw new Error("Invalid document path");
  }
  const suffix = normalized.slice("storage/verification/".length);
  try {
    return await readFile(path.join(verificationRoot(), suffix));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
