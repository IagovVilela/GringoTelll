import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function isPrismaClientCurrent(client: PrismaClient): boolean {
  const extended = client as PrismaClient & {
    auditLog?: { findMany: unknown };
    payout?: { findMany: unknown };
    category?: { findMany: unknown };
    package?: { findMany: unknown };
  };

  return (
    typeof extended.auditLog?.findMany === "function" &&
    typeof extended.payout?.findMany === "function" &&
    typeof extended.category?.findMany === "function" &&
    typeof extended.package?.findMany === "function"
  );
}

function getPrismaClient(): PrismaClient {
  const cached = globalForPrisma.prisma;

  if (cached && isPrismaClientCurrent(cached)) {
    return cached;
  }

  if (cached) {
    void cached.$disconnect();
  }

  const client = createPrismaClient();

  if (!isPrismaClientCurrent(client)) {
    throw new Error(
      "Prisma client is out of date. Stop the dev server, run `npx prisma generate`, then restart.",
    );
  }

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }

  return client;
}

export const prisma = getPrismaClient();
