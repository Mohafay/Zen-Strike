import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const CHANNELS = ["linkedin", "upwork"] as const;
export type Channel = (typeof CHANNELS)[number];

export const LABELS = ["positive", "neutral", "negative", "auto_reply", "inbound_pitch"] as const;
export type Label = (typeof LABELS)[number];

export const LABEL_NAMES: Record<Label, string> = {
  positive: "Positive",
  neutral: "Neutral",
  negative: "Negative",
  auto_reply: "Auto-reply / spam",
  inbound_pitch: "Inbound pitch",
};

/** Upwork proposal states as shown on the freelancer side. */
export const PROPOSAL_STATUSES = [
  "submitted", // sent, no client engagement yet
  "interviewing", // "Active proposals": client opened a conversation
  "offer",
  "hired",
  "declined",
  "withdrawn",
  "closed", // job closed / archived without hire
] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

/**
 * One row per prospect thread. For Upwork, one row per proposal (the proposal is
 * the first outbound "message"), with the client's room messages attached.
 * Timestamps are epoch milliseconds.
 */
export const conversations = sqliteTable(
  "conversations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    channel: text("channel").$type<Channel>().notNull(),
    externalId: text("external_id").notNull(),
    // "me" = I sent the first message (counts in the funnel); "them" = inbound, ignored.
    initiatedBy: text("initiated_by").$type<"me" | "them">().notNull().default("me"),
    personName: text("person_name"),
    company: text("company"),
    headline: text("headline"),
    profileUrl: text("profile_url"),
    threadUrl: text("thread_url"),
    jobTitle: text("job_title"),
    proposalStatus: text("proposal_status").$type<ProposalStatus>(),
    proposalStatusManual: integer("proposal_status_manual", { mode: "boolean" }).notNull().default(false),
    firstOutboundAt: integer("first_outbound_at"),
    firstReplyAt: integer("first_reply_at"),
    lastMessageAt: integer("last_message_at"),
    replied: integer("replied", { mode: "boolean" }).notNull().default(false),
    inboundCount: integer("inbound_count").notNull().default(0),
    outboundCount: integer("outbound_count").notNull().default(0),
    label: text("label").$type<Label>(),
    labelSource: text("label_source").$type<"ai" | "manual">(),
    labelReason: text("label_reason"),
    labeledInboundCount: integer("labeled_inbound_count").notNull().default(0),
    meetingAuto: integer("meeting_auto", { mode: "boolean" }).notNull().default(false),
    meetingEvidence: text("meeting_evidence"),
    meetingAt: integer("meeting_at"),
    // null = follow auto-detection; true/false = manual override
    meetingOverride: integer("meeting_override", { mode: "boolean" }),
    excluded: integer("excluded", { mode: "boolean" }).notNull().default(false),
    notes: text("notes"),
    syncFingerprint: text("sync_fingerprint"),
    source: text("source").$type<"seed" | "sync" | "manual">().notNull().default("sync"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("conv_channel_ext").on(t.channel, t.externalId),
    index("conv_first_out").on(t.firstOutboundAt),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    externalKey: text("external_key").notNull(),
    direction: text("direction").$type<"out" | "in">().notNull(),
    senderName: text("sender_name"),
    sentAt: integer("sent_at").notNull(),
    body: text("body").notNull(),
  },
  (t) => [uniqueIndex("msg_ext").on(t.externalKey), index("msg_conv").on(t.conversationId)],
);

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  source: text("source").notNull(), // linkedin | upwork | classify
  trigger: text("trigger").notNull(), // manual | cron | cli
  status: text("status").$type<"running" | "ok" | "error" | "skipped">().notNull(),
  startedAt: integer("started_at").notNull(),
  finishedAt: integer("finished_at"),
  threadsOpened: integer("threads_opened").notNull().default(0),
  conversationsUpdated: integer("conversations_updated").notNull().default(0),
  messagesAdded: integer("messages_added").notNull().default(0),
  proposalsSeen: integer("proposals_seen").notNull().default(0),
  error: text("error"),
  log: text("log"),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type SyncRun = typeof syncRuns.$inferSelect;
