import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { PrismaClient } from "@prisma/client";

function createDatabase() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) return new PrismaClient({ datasourceUrl: process.env.UZHAVAR_DATABASE_URL });

  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!authToken) throw new Error("Set TURSO_AUTH_TOKEN when TURSO_DATABASE_URL is configured");
  return new PrismaClient({ adapter: new PrismaLibSQL({ url, authToken }) });
}

const globalDb = globalThis as typeof globalThis & { prisma?: PrismaClient };
export const db = globalDb.prisma ?? createDatabase();
if (process.env.NODE_ENV !== "production") globalDb.prisma = db;
