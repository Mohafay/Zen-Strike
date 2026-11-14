import { getDb, schema } from "./db";

/** All conversations (metadata only). A few thousand rows is trivial for SQLite + JS. */
export function allConversations() {
  return getDb().select().from(schema.conversations).all();
}
