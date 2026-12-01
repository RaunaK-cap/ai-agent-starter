// SHORT-TERM MEMORY.
// Models remember nothing between calls. "Memory" = sending the earlier conversation again.
// The SDK does this for you if you pass a `session` to run(): before the run it calls getItems(),
// after the run it calls addItems() with the new messages and tool calls.
// This class stores those items in Postgres, so a chat survives restarts and can be continued later.

import type { AgentInputItem, Session } from "@openai/agents";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "../db/client";

// Only the last N items go back to the model: older ones cost tokens and rarely help.
const HISTORY_LIMIT = 60;

export class PostgresSession implements Session {
  constructor(private sessionId: string) {}

  async getSessionId() {
    return this.sessionId;
  }

  async getItems(limit = HISTORY_LIMIT): Promise<AgentInputItem[]> {
    const rows = await db
      .select({ item: schema.sessionItems.item })
      .from(schema.sessionItems)
      .where(eq(schema.sessionItems.sessionId, this.sessionId))
      .orderBy(desc(schema.sessionItems.id))
      .limit(limit);
    return trimToTurnStart(rows.reverse().map((row) => row.item as AgentInputItem));
  }

  async addItems(items: AgentInputItem[]) {
    if (items.length === 0) return;
    await db.insert(schema.sessionItems).values(items.map((item) => ({ sessionId: this.sessionId, item })));
  }

  async popItem(): Promise<AgentInputItem | undefined> {
    const [last] = await db
      .select()
      .from(schema.sessionItems)
      .where(eq(schema.sessionItems.sessionId, this.sessionId))
      .orderBy(desc(schema.sessionItems.id))
      .limit(1);
    if (!last) return undefined;
    await db.delete(schema.sessionItems).where(inArray(schema.sessionItems.id, [last.id]));
    return last.item as AgentInputItem;
  }

  async clearSession() {
    await db.delete(schema.sessionItems).where(eq(schema.sessionItems.sessionId, this.sessionId));
  }

  // All items in order, for debugging or a "memory" view.
  async all() {
    const rows = await db
      .select({ item: schema.sessionItems.item })
      .from(schema.sessionItems)
      .where(eq(schema.sessionItems.sessionId, this.sessionId))
      .orderBy(asc(schema.sessionItems.id));
    return rows.map((row) => row.item as AgentInputItem);
  }
}

// Cutting history at a random point can leave a tool result without its tool call,
// which the API rejects. Start the window at a user message instead.
function trimToTurnStart(items: AgentInputItem[]) {
  const start = items.findIndex((item: any) => item.role === "user");
  return start > 0 ? items.slice(start) : items;
}
