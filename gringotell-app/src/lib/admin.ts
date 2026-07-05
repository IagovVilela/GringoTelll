import { getCurrentUser } from "./auth";
import { prisma } from "./prisma";
import { jsonError } from "./api";
import type { User } from "@prisma/client";

export async function requireAdmin(): Promise<User | Response> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return jsonError("Unauthorized", 401);
  }
  return user;
}

export async function logAudit(
  adminId: string,
  action: string,
  entityType: string,
  entityId: string,
  details?: Record<string, unknown>,
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      adminId,
      action,
      entityType,
      entityId,
      details: details ? JSON.stringify(details) : null,
    },
  });
}
