import type { Db } from "@/server/db";

export async function isDatabaseReady(db: Db): Promise<boolean> {
  try {
    await db.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
