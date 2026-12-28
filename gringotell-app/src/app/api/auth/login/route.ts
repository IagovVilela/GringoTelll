import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, verifyPassword } from "@/lib/auth";
import { jsonError, jsonSuccess } from "@/lib/api";
import { loginSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid data");
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        specialistProfile: {
          select: { id: true, verificationStatus: true },
        },
      },
    });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return jsonError("Invalid email or password", 401);
    }

    if (user.isBanned || !user.isActive) {
      return jsonError("Account suspended", 403);
    }

    await createSession(user.id);

    return jsonSuccess({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        specialistProfile: user.specialistProfile,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login failed:", error);
    return jsonError("Login failed", 500);
  }
}
