import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { clock } from "@/lib/format";
import type { AgentTurn } from "@/lib/run-view";
import { agentMeta } from "./agent-meta";
import { Markdown } from "./markdown";
import { ToolCallRow } from "./tool-call-row";

// One agent speaking: its name, the text it streams, and the tools it used.
export function AgentTurnItem({ turn, live }: { turn: AgentTurn; live: boolean }) {
  const meta = agentMeta(turn.agent);
  const Icon = meta.icon;
  const thinking = live && !turn.finished && !turn.text && turn.tools.length === 0;

  return (
    <div className="flex gap-3">
      <span
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-[5px] border bg-card",
          live && !turn.finished && "border-live/60 text-live",
        )}
      >
        <Icon className="size-3.5" />
      </span>

      <div className="min-w-0 flex-1 space-y-2">
        {!turn.continued && (
          <div className="flex items-baseline gap-2">
            <span className="text-[12.5px] font-medium">{meta.label}</span>
            <span className="text-[11px] text-muted-foreground">{meta.role}</span>
            <span className="ml-auto text-[10.5px] text-muted-foreground tabular">{clock(turn.at)}</span>
          </div>
        )}

        {turn.text && <Markdown text={turn.text} />}

        {turn.tools.length > 0 && (
          <div className="space-y-1.5">
            {turn.tools.map((call) => (
              <ToolCallRow key={call.callId || call.at} call={call} />
            ))}
          </div>
        )}

        {thinking && (
          <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <Loader2 className="size-3 animate-spin" /> Thinking…
          </p>
        )}
      </div>
    </div>
  );
}
