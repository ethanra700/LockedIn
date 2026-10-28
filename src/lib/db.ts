import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaConnectionString?: string;
};

const connectionString = process.env.DATABASE_URL;
const cachedPrisma =
  globalForPrisma.prismaConnectionString === connectionString
    ? globalForPrisma.prisma
    : undefined;

// Environment reloads must not keep a pool connected to the previous database.
if (globalForPrisma.prisma && !cachedPrisma) {
  void globalForPrisma.prisma.$disconnect().catch(() => {});
}

export const prisma =
  cachedPrisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaConnectionString = connectionString;
}
