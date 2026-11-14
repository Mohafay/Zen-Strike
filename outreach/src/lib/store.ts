import { createHash } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Channel, ProposalStatus } from "./schema";
import { detectMeeting } from "./meetings";

export type ThreadMessage = { direction: "out" | "in"; senderName?: string | null; sentAt: number; body: string };

export type ThreadInput = {
  channel: Channel;
  externalId: string;
  personName?: string | null;
  company?: string | null;
  headline?: string | null;
  profileUrl?: string | null;
  threadUrl?: string | null;
  jobTitle?: string | null;
  proposalStatus?: ProposalStatus | null;
  /** Upwork: proposal date = first outbound touch. */
  proposalSubmittedAt?: number | null;
  /** Set when the thread's oldest message was actually reached while reading. */
  reachedThreadStart?: boolean;
  /** The thread belongs to something I started elsewhere (e.g. an Upwork proposal). */
  initiatedByMe?: boolean;
  fingerprint?: string | null;
  source?: "seed" | "sync" | "manual";
  messages: ThreadMessage[];
};

const sha = (s: string) => createHash("sha1").update(s).digest("hex");

export function findConversation(channel: Channel, externalId: string) {
  return getDb()
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.channel, channel), eq(schema.conversations.externalId, externalId)))
    .get();
}

/** Insert/update one thread and its messages, then recompute the derived funnel fields. */
export function upsertThread(t: ThreadInput): { id: number; messagesAdded: number; ignored: boolean } {
  const db = getDb();
  const now = Date.now();
  const existing = findConversation(t.channel, t.externalId);
  const sorted = [...t.messages].sort((a, b) => a.sentAt - b.sentAt);

  // Who started it? Proposals are always mine. Otherwise the oldest message decides,
  // but only trust that if we reached the top of the thread (or already knew).
  let initiatedBy: "me" | "them" = existing?.initiatedBy ?? "me";
  if (t.proposalSubmittedAt || t.initiatedByMe || existing?.externalId.startsWith("proposal-")) initiatedBy = "me";
  else if (!existing || existing.outboundCount + existing.inboundCount === 0) {
    if (sorted.length && t.reachedThreadStart !== false) initiatedBy = sorted[0].direction === "out" ? "me" : "them";
  }

  const base = {
    personName: t.personName ?? existing?.personName ?? null,
    company: t.company ?? existing?.company ?? null,
    headline: t.headline ?? existing?.headline ?? null,
    profileUrl: t.profileUrl ?? existing?.profileUrl ?? null,
    threadUrl: t.threadUrl ?? existing?.threadUrl ?? null,
    jobTitle: t.jobTitle ?? existing?.jobTitle ?? null,
    proposalStatus: existing?.proposalStatusManual
      ? existing.proposalStatus
      : (t.proposalStatus ?? existing?.proposalStatus ?? null),
    syncFingerprint: t.fingerprint ?? existing?.syncFingerprint ?? null,
    initiatedBy,
    updatedAt: now,
  };

  let id: number;
  if (existing) {
    db.update(schema.conversations).set(base).where(eq(schema.conversations.id, existing.id)).run();
    id = existing.id;
  } else {
    id = db
      .insert(schema.conversations)
      .values({
        ...base,
        channel: t.channel,
        externalId: t.externalId,
        firstOutboundAt: t.proposalSubmittedAt ?? null,
        source: t.source ?? "sync",
        createdAt: now,
      })
      .returning({ id: schema.conversations.id })
      .get().id;
  }

  // Inbound-first threads: keep only the marker row so we don't reopen them; store no message text.
  if (initiatedBy === "them") {
    db.delete(schema.messages).where(eq(schema.messages.conversationId, id)).run();
    return { id, messagesAdded: 0, ignored: true };
  }

  let added = 0;
  const seen = new Map<string, number>();
  for (const m of sorted) {
    const day = new Date(m.sentAt).toISOString().slice(0, 10);
    const k0 = `${t.channel}|${t.externalId}|${m.direction}|${day}|${m.body.trim().slice(0, 500)}`;
    const n = (seen.get(k0) ?? 0) + 1;
    seen.set(k0, n);
    const res = db
      .insert(schema.messages)
      .values({
        conversationId: id,
        externalKey: sha(`${k0}#${n}`),
        direction: m.direction,
        senderName: m.senderName ?? null,
        sentAt: m.sentAt,
        body: m.body,
      })
      .onConflictDoNothing()
      .run();
    added += res.changes;
  }

  recompute(id, t.proposalSubmittedAt ?? null);
  return { id, messagesAdded: added, ignored: false };
}

/** Rebuild derived fields (first/last dates, replied, counts, meeting detection) from stored messages. */
export function recompute(id: number, proposalSubmittedAt: number | null = null) {
  const db = getDb();
  const conv = db.select().from(schema.conversations).where(eq(schema.conversations.id, id)).get();
  if (!conv) return;
  const msgs = db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, id))
    .orderBy(asc(schema.messages.sentAt))
    .all();
  const outs = msgs.filter((m) => m.direction === "out");
  const firstOut = Math.min(
    proposalSubmittedAt ?? Infinity,
    conv.channel === "upwork" && conv.firstOutboundAt ? conv.firstOutboundAt : Infinity,
    outs[0]?.sentAt ?? Infinity,
  );
  const firstOutboundAt = Number.isFinite(firstOut) ? firstOut : null;
  const replies = msgs.filter((m) => m.direction === "in" && (firstOutboundAt === null || m.sentAt >= firstOutboundAt));
  const hit = detectMeeting(msgs);
  db.update(schema.conversations)
    .set({
      firstOutboundAt,
      firstReplyAt: replies[0]?.sentAt ?? null,
      lastMessageAt: msgs.at(-1)?.sentAt ?? firstOutboundAt,
      replied: replies.length > 0,
      inboundCount: msgs.length - outs.length,
      outboundCount: outs.length,
      meetingAuto: !!hit,
      meetingEvidence: hit?.evidence ?? null,
      meetingAt: hit?.at ?? conv.meetingAt ?? null,
    })
    .where(eq(schema.conversations.id, id))
    .run();
}
