import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { loginSchema, registerSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
    }

    const { email, password, name, role, nationality, phone } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return jsonError("Email already registered", 409);
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role,
        nationality,
        phone: phone || undefined,
        ...(role === "SPECIALIST"
          ? {
              specialistProfile: {
                create: {
                  bio: "",
                  languages: "",
                  categories: "",
                },
              },
            }
          : {}),
      },
    });

    await createSession(user.id);

    return jsonSuccess({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch {
    return jsonError("Registration failed", 500);
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonSuccess({ user: null });
  }

  return jsonSuccess({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      nationality: user.nationality,
      specialistProfile: user.specialistProfile,
    },
  });
}
