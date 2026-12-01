"use client";

// The live line at the bottom of a chat: who is working, on what, and for how long.
// It ticks every second, so the chat never looks frozen while the AI thinks.

import { useEffect, useState } from "react";
import { Loader2, Pause } from "lucide-react";
import { humanize } from "@/lib/format";
import type { Activity } from "@/lib/run-view";
import { agentMeta, isAgentName } from "./agent-meta";

// Tool names in plain English for the status line. Add yours; anything missing is humanized.
const doing: Record<string, string> = {
  calculator: "doing the maths",
  get_current_time: "checking the time",
  fetch_url: "reading a web page",
  search_knowledge: "searching the knowledge base",
  remember: "saving to memory",
  recall: "reading memory",
  send_email: "sending the email",
};

function describe(tool: string) {
  if (isAgentName(tool)) return `asking the ${agentMeta(tool).label.toLowerCase()}`;
  return doing[tool] ?? humanize(tool).toLowerCase();
}

export function WorkingBar({ activity, waiting }: { activity?: Activity; waiting: boolean }) {
  const now = useNow(!waiting && Boolean(activity));

  if (waiting) {
    return (
      <p className="ml-9 flex items-center gap-2 text-[11.5px] text-warn">
        <Pause className="size-3" /> Waiting for your approval above
      </p>
    );
  }
  if (!activity) return null;

  const meta = agentMeta(activity.agent);
  const seconds = Math.max(0, Math.floor((now - activity.since) / 1000));
  return (
    <p className="ml-9 flex items-center gap-2 text-[11.5px] text-muted-foreground" aria-live="polite">
      <Loader2 className="size-3 animate-spin text-live" />
      <span className="font-medium text-foreground">{meta.label}</span>
      <span className="truncate">{activity.tool ? `· ${describe(activity.tool)}…` : "is thinking…"}</span>
      <span className="ml-auto tabular">{seconds}s</span>
    </p>
  );
}

// The current time, updated every second while `on`.
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}
