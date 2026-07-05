import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import { requireAdmin, logAudit } from "@/lib/admin";
import { hashPassword } from "@/lib/auth";
import { parsePhoneBR } from "@/lib/format-input";
import type { UserRole } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (admin instanceof Response) return admin;

    const role = request.nextUrl.searchParams.get("role") as UserRole | null;

    const users = await prisma.user.findMany({
    where: role ? { role } : undefined,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      nationality: true,
      phone: true,
      isBanned: true,
      bannedAt: true,
      banReason: true,
      createdAt: true,
      specialistProfile: {
        select: { id: true, verificationStatus: true, city: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonSuccess({ users });
  } catch (error) {
    console.error("GET /api/admin/users failed:", error);
    return jsonError("Failed to load users", 500);
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const body = await request.json();
  const { userId, name, phone, nationality, isBanned, banReason, newPassword } =
    body as {
      userId?: string;
      name?: string;
      phone?: string;
      nationality?: string;
      isBanned?: boolean;
      banReason?: string;
      newPassword?: string;
    };

  if (!userId) {
    return jsonError("userId required");
  }

  if (userId === admin.id) {
    return jsonError("Cannot modify your own admin account");
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    return jsonError("User not found", 404);
  }

  const data: {
    name?: string;
    phone?: string;
    nationality?: string;
    isBanned?: boolean;
    bannedAt?: Date | null;
    banReason?: string | null;
    passwordHash?: string;
  } = {};

  if (name !== undefined) data.name = name;
  if (phone !== undefined) data.phone = phone ? parsePhoneBR(phone) : undefined;
  if (nationality !== undefined) data.nationality = nationality;

  if (isBanned !== undefined) {
    data.isBanned = isBanned;
    data.bannedAt = isBanned ? new Date() : null;
    data.banReason = isBanned ? banReason ?? "Banned by admin" : null;

    if (isBanned) {
      await prisma.session.deleteMany({ where: { userId } });
    }
  }

  if (newPassword) {
    if (newPassword.length < 8) {
      return jsonError("Password must be at least 8 characters");
    }
    data.passwordHash = await hashPassword(newPassword);
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No fields to update");
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isBanned: true,
    },
  });

  const action = isBanned !== undefined
    ? isBanned
      ? "BAN_USER"
      : "UNBAN_USER"
    : newPassword
      ? "RESET_PASSWORD"
      : "UPDATE_USER";

  await logAudit(admin.id, action, "User", userId, {
    name,
    phone,
    nationality,
    isBanned,
    banReason,
    passwordReset: !!newPassword,
  });

  return jsonSuccess({ user });
}
