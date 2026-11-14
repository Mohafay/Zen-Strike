import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/**
 * Local-first SQLite. Tables are created on first use, so there is no migration
 * step to run. Keep this DDL in step with schema.ts.
 */
const DDL = `
CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL,
  external_id TEXT NOT NULL,
  initiated_by TEXT NOT NULL DEFAULT 'me',
  person_name TEXT, company TEXT, headline TEXT, profile_url TEXT, thread_url TEXT,
  job_title TEXT, proposal_status TEXT,
  proposal_status_manual INTEGER NOT NULL DEFAULT 0,
  first_outbound_at INTEGER, first_reply_at INTEGER, last_message_at INTEGER,
  replied INTEGER NOT NULL DEFAULT 0,
  inbound_count INTEGER NOT NULL DEFAULT 0,
  outbound_count INTEGER NOT NULL DEFAULT 0,
  label TEXT, label_source TEXT, label_reason TEXT,
  labeled_inbound_count INTEGER NOT NULL DEFAULT 0,
  meeting_auto INTEGER NOT NULL DEFAULT 0,
  meeting_evidence TEXT, meeting_at INTEGER, meeting_override INTEGER,
  excluded INTEGER NOT NULL DEFAULT 0,
  notes TEXT, sync_fingerprint TEXT,
  source TEXT NOT NULL DEFAULT 'sync',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS conv_channel_ext ON conversations(channel, external_id);
CREATE INDEX IF NOT EXISTS conv_first_out ON conversations(first_outbound_at);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  external_key TEXT NOT NULL,
  direction TEXT NOT NULL,
  sender_name TEXT,
  sent_at INTEGER NOT NULL,
  body TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS msg_ext ON messages(external_key);
CREATE INDEX IF NOT EXISTS msg_conv ON messages(conversation_id);
CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL, trigger TEXT NOT NULL, status TEXT NOT NULL,
  started_at INTEGER NOT NULL, finished_at INTEGER,
  threads_opened INTEGER NOT NULL DEFAULT 0,
  conversations_updated INTEGER NOT NULL DEFAULT 0,
  messages_added INTEGER NOT NULL DEFAULT 0,
  proposals_seen INTEGER NOT NULL DEFAULT 0,
  error TEXT, log TEXT
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

export function dbPath() {
  return path.resolve(process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "outreach.db"));
}

type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

const g = globalThis as unknown as { __zsDb?: DB };

export function getDb(): DB {
  if (g.__zsDb) return g.__zsDb;
  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL"); // lets the sync process write while the app reads
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(DDL);
  g.__zsDb = drizzle(sqlite, { schema }) as DB;
  return g.__zsDb;
}

export { schema };
