import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const PRIVATE_ROOT = path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "verification");

export function privateDocumentPath(userId: string, fileName: string): string {
  return path.join(PRIVATE_ROOT, userId, fileName);
}

export async function savePrivateDocument(
  userId: string,
  fileName: string,
  buffer: Buffer,
): Promise<string> {
  const dir = path.join(PRIVATE_ROOT, userId);
  await mkdir(dir, { recursive: true });
  const fullPath = path.join(dir, fileName);
  await writeFile(fullPath, buffer);
  return path.relative(process.cwd(), fullPath).replaceAll("\\", "/");
}

export async function readPrivateDocument(relativePath: string): Promise<Buffer> {
  const normalized = relativePath.replaceAll("\\", "/");
  if (!normalized.startsWith("storage/verification/")) {
    throw new Error("Invalid document path");
  }
  const fullPath = path.join(/*turbopackIgnore: true*/ process.cwd(), normalized);
  return readFile(fullPath);
}
