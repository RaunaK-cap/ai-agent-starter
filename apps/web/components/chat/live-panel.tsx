"use client";

// The "Live" tab of the inspector: numbers that update while the agent works.
// Great for demos: tokens and cost tick up, agents light up, approvals and guardrails are listed.

import { BookOpen, Check, Clock, ShieldAlert, X } from "lucide-react";
import { Panel } from "@/components/frame";
import { cn } from "@/lib/utils";
import { clock, duration, humanize, tokens, usd } from "@/lib/format";
import type { RunView } from "@/lib/run-view";
import { agentMeta } from "./agent-meta";

export function LivePanel({ view }: { view: RunView }) {
  return (
    <div className="space-y-5">
      <UsageCard view={view} />
      <AgentsCard view={view} />
      <SafetyCard view={view} />
      <RetrievalSummary view={view} />
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border bg-background px-2.5 py-2">
      <p className="text-[10px] tracking-[0.12em] text-muted-foreground uppercase">{label}</p>
      <p className="mt-0.5 text-[15px] font-medium tabular">{value}</p>
      {sub && <p className="text-[10.5px] text-muted-foreground tabular">{sub}</p>}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="hatch border p-3 text-[11px] text-muted-foreground">{children}</p>;
}

function UsageCard({ view }: { view: RunView }) {
  const { usage, spans } = view;
  const elapsed = view.startedAt && view.lastAt ? duration(view.startedAt, view.lastAt) : "—";
  const errors = spans.filter((s) => s.error).length;
  return (
    <Panel title="Usage" aside={<span className="flex items-center gap-1"><Clock className="size-3" />{elapsed}</span>}>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Tokens" value={tokens(usage.totalTokens)} sub={`${tokens(usage.inputTokens)} in · ${tokens(usage.outputTokens)} out`} />
        <Stat label="Cost" value={usd(usage.costUsd)} sub="estimate, see llm.ts" />
        <Stat label="Model calls" value={String(usage.requests)} />
        <Stat label="Tool calls" value={String(view.toolCount)} sub={errors ? `${errors} span errors` : undefined} />
      </div>
    </Panel>
  );
}

function AgentsCard({ view }: { view: RunView }) {
  const working = view.activity?.agent;
  return (
    <Panel title="Agents">
      {view.agentsSeen.length === 0 ? (
        <Empty>No agent has spoken yet.</Empty>
      ) : (
        <ul className="space-y-1.5">
          {view.agentsSeen.map((name) => {
            const meta = agentMeta(name);
            const Icon = meta.icon;
            const active = working === name && view.status === "running";
            return (
              <li key={name} className="flex items-center gap-2 text-[12px]">
                <span className={cn("grid size-5 place-items-center rounded-[4px] border", active && "border-live/60 text-live")}>
                  <Icon className="size-3" />
                </span>
                <span>{meta.label}</span>
                <span className="text-[11px] text-muted-foreground">{meta.role}</span>
                <span className={cn("ml-auto size-1.5", active ? "animate-pulse bg-live" : "bg-line-2")} />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function SafetyCard({ view }: { view: RunView }) {
  const items = [
    ...view.approvals.map((a) => ({ at: a.at, kind: "approval" as const, a })),
    ...view.guardrails.map((g) => ({ at: g.at, kind: "guardrail" as const, g })),
  ].sort((x, y) => x.at - y.at);

  return (
    <Panel title="Approvals & guardrails">
      {items.length === 0 ? (
        <Empty>Nothing needed approval and no guardrail tripped.</Empty>
      ) : (
        <ol className="space-y-2">
          {items.map((item, index) =>
            item.kind === "approval" ? (
              <li key={index} className="flex items-center gap-2 text-[11.5px]">
                {item.a.approved === undefined ? (
                  <span className="size-1.5 animate-pulse bg-warn" />
                ) : item.a.approved ? (
                  <Check className="size-3 text-live" />
                ) : (
                  <X className="size-3 text-destructive" />
                )}
                <span className="flex-1">{humanize(item.a.tool)}</span>
                <span className="text-muted-foreground">
                  {item.a.approved === undefined ? "waiting" : item.a.approved ? "approved" : "rejected"}
                </span>
              </li>
            ) : (
              <li key={index} className="flex items-start gap-2 text-[11.5px]">
                <ShieldAlert className="mt-0.5 size-3 shrink-0 text-destructive" />
                <span className="flex-1">
                  {item.g.guardrail} <span className="text-muted-foreground">({item.g.stage})</span>
                  <span className="block text-[11px] text-muted-foreground">{item.g.message}</span>
                </span>
                <span className="text-[10.5px] text-muted-foreground tabular">{clock(item.at)}</span>
              </li>
            ),
          )}
        </ol>
      )}
    </Panel>
  );
}

function RetrievalSummary({ view }: { view: RunView }) {
  return (
    <Panel title="Retrieval">
      {view.retrievals.length === 0 ? (
        <Empty>No knowledge searches yet.</Empty>
      ) : (
        <ol className="space-y-2">
          {view.retrievals.map((r, index) => (
            <li key={index} className="text-[11.5px]">
              <span className="flex items-center gap-2">
                <BookOpen className="size-3 text-chart-2" />
                <span className="truncate">“{r.query}”</span>
              </span>
              <span className="ml-5 text-[11px] text-muted-foreground tabular">
                {r.hits.length} hits{r.hits[0] ? ` · best ${r.hits[0].score.toFixed(2)} (${r.hits[0].source})` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
