"use client";

// Every raw event of the chat, like a terminal. Click a line to see its JSON.
// This is exactly what the backend streamed: the best way to learn what the agent really does.

import { useState } from "react";
import type { StoredEvent } from "@adk/shared";
import { cn } from "@/lib/utils";
import { clock } from "@/lib/format";
import { JsonBlock } from "./json-block";

// One short line per event.
function describe(event: StoredEvent): string {
  switch (event.type) {
    case "run.started":
      return event.question;
    case "user.message":
      return event.text;
    case "run.status":
      return event.status;
    case "run.finished":
      return event.status + (event.error ? ` — ${event.error}` : "");
    case "agent.started":
    case "agent.finished":
      return event.agent;
    case "agent.text":
      return event.delta.trim();
    case "tool.called":
      return `${event.agent} → ${event.tool}`;
    case "tool.result":
      return `${event.tool} ${event.ok ? "ok" : "error"}`;
    case "approval.needed":
      return `${event.agent} wants ${event.tool}`;
    case "approval.resolved":
      return event.approved ? "approved" : "rejected";
    case "guardrail.tripped":
      return `${event.guardrail} (${event.stage}): ${event.message}`;
  }
}

export function LogView({ events }: { events: StoredEvent[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [showText, setShowText] = useState(false);

  // Text arrives word by word; hide those lines by default to keep the log readable.
  const visible = showText ? events : events.filter((e) => e.type !== "agent.text");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <label className="flex items-center gap-2 border-b px-3 py-2 text-[11px] text-muted-foreground">
        <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} />
        show text tokens ({events.length - events.filter((e) => e.type !== "agent.text").length})
      </label>

      <ol className="min-h-0 flex-1 overflow-y-auto py-1 font-mono text-[11px]">
        {visible.length === 0 && <li className="px-3 py-2 text-muted-foreground">No events.</li>}
        {visible.map((event) => (
          <li key={event.seq}>
            <button
              onClick={() => setOpen(open === event.seq ? null : event.seq)}
              className="flex w-full gap-2 px-3 py-0.5 text-left hover:bg-muted/60"
            >
              <span className="shrink-0 text-muted-foreground tabular">{clock(event.at)}</span>
              <span className={cn("w-28 shrink-0 truncate", typeColor(event))}>{event.type}</span>
              <span className="min-w-0 truncate text-ink-2">{describe(event)}</span>
            </button>
            {open === event.seq && (
              <div className="px-3 pb-2">
                <JsonBlock value={event} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function typeColor(event: StoredEvent) {
  if (event.type === "approval.needed") return "text-warn";
  if (event.type === "guardrail.tripped") return "text-destructive";
  if (event.type === "tool.result" && !event.ok) return "text-destructive";
  if (event.type === "run.finished" && event.status === "failed") return "text-destructive";
  if (event.type === "tool.result" || event.type === "run.finished") return "text-live";
  return "text-muted-foreground";
}
