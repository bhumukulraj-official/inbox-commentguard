import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { isDatabaseReady } from "@/server/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const ready = await isDatabaseReady(getDb());
  return NextResponse.json(
    { status: ready ? "ready" : "unavailable", database: ready ? "ok" : "unreachable" },
    { status: ready ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
