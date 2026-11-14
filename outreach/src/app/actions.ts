"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { LABELS, PROPOSAL_STATUSES, type Label, type ProposalStatus } from "@/lib/schema";
import { saveSettings, type Settings } from "@/lib/settings";
import { reschedule } from "@/lib/scheduler";
import { clearSeed, seedDemo } from "@/lib/seed";
import cron from "node-cron";

export type ConvPatch = {
  label?: Label | null;
  meetingOverride?: boolean | null;
  excluded?: boolean;
  proposalStatus?: ProposalStatus | null;
  notes?: string;
};

export async function updateConversation(id: number, patch: ConvPatch) {
  const set: Partial<typeof schema.conversations.$inferInsert> = { updatedAt: Date.now() };
  if ("label" in patch) {
    if (patch.label !== null && !LABELS.includes(patch.label as Label)) throw new Error("bad label");
    set.label = patch.label ?? null;
    // Clearing a label hands it back to the AI; setting one locks it as manual.
    set.labelSource = patch.label ? "manual" : null;
    set.labelReason = patch.label ? null : null;
    set.labeledInboundCount = 0;
  }
  if ("meetingOverride" in patch) set.meetingOverride = patch.meetingOverride ?? null;
  if ("excluded" in patch) set.excluded = !!patch.excluded;
  if ("proposalStatus" in patch) {
    if (patch.proposalStatus && !PROPOSAL_STATUSES.includes(patch.proposalStatus)) throw new Error("bad status");
    set.proposalStatus = patch.proposalStatus ?? null;
    set.proposalStatusManual = !!patch.proposalStatus;
  }
  if ("notes" in patch) set.notes = patch.notes ?? null;
  getDb().update(schema.conversations).set(set).where(eq(schema.conversations.id, id)).run();
  revalidatePath("/");
  revalidatePath("/conversations");
}

export async function getThread(id: number) {
  return getDb()
    .select({ direction: schema.messages.direction, sentAt: schema.messages.sentAt, body: schema.messages.body, senderName: schema.messages.senderName })
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, id))
    .orderBy(asc(schema.messages.sentAt))
    .all();
}

export async function saveSettingsAction(s: Settings): Promise<{ ok: boolean; error?: string }> {
  const exprs = s.syncCron.split("|").map((x) => x.trim()).filter(Boolean);
  const bad = exprs.find((e) => !cron.validate(e));
  if (bad) return { ok: false, error: `Invalid schedule: "${bad}"` };
  if (exprs.length > 6) return { ok: false, error: "Keep it to 6 syncs a day or fewer." };
  if (s.minDelaySec < 3 || s.maxDelaySec < s.minDelaySec) return { ok: false, error: "Delays must be at least 3 s, and max ≥ min." };
  saveSettings({
    ...s,
    maxThreadsPerRun: Math.min(Math.max(1, s.maxThreadsPerRun), 60),
    maxThreadsPerDay: Math.min(Math.max(1, s.maxThreadsPerDay), 200),
  });
  reschedule();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function demoDataAction(op: "clear" | "seed") {
  if (op === "clear") clearSeed();
  else seedDemo();
  revalidatePath("/", "layout");
}
