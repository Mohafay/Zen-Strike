import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { and, asc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { LABELS, type Label } from "./schema";

const MODEL = "claude-opus-5-5";

const SYSTEM = `You label replies to cold outreach for Zen Strike, an AI automation agency. The agency owner messaged a prospect first (LinkedIn DM or Upwork proposal). You see the whole thread and label the PROSPECT's replies as one overall label for the thread.

Labels:
- positive: interested, asks for details/pricing/a call, agrees to talk, shares a booking link, or says "maybe later, reach out in <time>" with clear openness.
- neutral: polite but non-committal, a question without clear interest, "thanks", referral to someone else without enthusiasm.
- negative: not interested, no budget, already has a provider, asks to stop, rude.
- auto_reply: out-of-office, automated messages, canned acknowledgements, link spam, or messages that are clearly not written in response to the outreach.
- inbound_pitch: the prospect pitches their own services/product back instead of engaging with the offer.

If the replies change over time, use the most recent clear stance. Keep the reason to one short sentence.`;

const Output = z.object({
  label: z.enum(LABELS),
  reason: z.string(),
});

export type ClassifyResult = { label: Label; reason: string };

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

function transcript(msgs: { direction: string; sentAt: number; body: string }[]) {
  return msgs
    .map((m) => `[${new Date(m.sentAt).toISOString().slice(0, 10)}] ${m.direction === "out" ? "ME" : "PROSPECT"}: ${m.body}`)
    .join("\n\n");
}

export async function classifyThread(conversationId: number): Promise<ClassifyResult | null> {
  const db = getDb();
  const msgs = db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversationId))
    .orderBy(asc(schema.messages.sentAt))
    .all();
  if (!msgs.some((m) => m.direction === "in")) return null;

  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    // If the primary model declines, the API retries on a fallback model in the same call.
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Output) },
    system: SYSTEM,
    messages: [{ role: "user", content: `Thread:\n\n${transcript(msgs)}\n\nLabel the prospect's replies.` }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) return null;
  return response.parsed_output;
}

/**
 * Label every replied thread that has new inbound messages since its last AI label.
 * Manual labels are never overwritten.
 */
export async function classifyPending(log: (s: string) => void = console.log, limit = 200) {
  const db = getDb();
  const c = schema.conversations;
  const pending = db
    .select({ id: c.id, inboundCount: c.inboundCount, personName: c.personName })
    .from(c)
    .where(
      and(
        eq(c.initiatedBy, "me"),
        eq(c.replied, true),
        or(isNull(c.labelSource), eq(c.labelSource, "ai")),
        or(isNull(c.label), gt(c.inboundCount, c.labeledInboundCount)),
      ),
    )
    .orderBy(sql`${c.lastMessageAt} desc`)
    .limit(limit)
    .all();

  let done = 0;
  for (const p of pending) {
    try {
      const r = await classifyThread(p.id);
      if (!r) continue;
      db.update(c)
        .set({ label: r.label, labelReason: r.reason, labelSource: "ai", labeledInboundCount: p.inboundCount, updatedAt: Date.now() })
        .where(eq(c.id, p.id))
        .run();
      done++;
      log(`labelled ${p.personName ?? p.id}: ${r.label}`);
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        log("Claude API: no valid API key. Set ANTHROPIC_API_KEY in .env to enable labelling.");
        break;
      }
      if (err instanceof Anthropic.RateLimitError) {
        log("Claude API rate limit hit; remaining threads will be labelled next sync.");
        break;
      }
      if (err instanceof Anthropic.APIError) {
        log(`Claude API error ${err.status} on thread ${p.id}: ${err.message}`);
        continue;
      }
      if (err instanceof Error && /api key|apiKey|authentication/i.test(err.message)) {
        log("Claude API: no API key found. Set ANTHROPIC_API_KEY in .env to enable labelling.");
        break;
      }
      throw err;
    }
  }
  return { pending: pending.length, labelled: done };
}
