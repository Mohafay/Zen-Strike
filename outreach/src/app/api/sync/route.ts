import { NextResponse } from "next/server";
import { recentRuns, runningSync, startSync, type SyncSource } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function GET() {
  const running = runningSync() ?? null;
  const last = recentRuns(1)[0] ?? null;
  return NextResponse.json({ running, last });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { source?: SyncSource };
  const source: SyncSource = body.source === "linkedin" || body.source === "upwork" ? body.source : "all";
  const r = startSync(source, "manual");
  return NextResponse.json(r, { status: r.started ? 202 : 409 });
}
