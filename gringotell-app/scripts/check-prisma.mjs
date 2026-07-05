import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const categories = await prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
console.log("categories:", categories.length, categories.map((c) => c.slug).join(", "));
await prisma.$disconnect();
