"use client";

// A trace as a waterfall: each span is a bar placed on a shared timeline, indented under its parent.
// Long bars = slow steps. Red = errors. Click a row to see its details (tool input/output, tokens...).

import { useMemo, useState } from "react";
import type { SpanRecord } from "@adk/shared";
import { cn } from "@/lib/utils";
import { duration } from "@/lib/format";
import { JsonBlock } from "@/components/chat/json-block";

// Colour per span kind, so you can spot model calls vs tools at a glance.
const kindStyle: Record<string, { bar: string; label: string }> = {
  agent: { bar: "bg-foreground/25", label: "agent" },
  response: { bar: "bg-chart-2", label: "model" },
  generation: { bar: "bg-chart-2", label: "model" },
  function: { bar: "bg-chart-3", label: "tool" },
  guardrail: { bar: "bg-chart-4", label: "guard" },
  handoff: { bar: "bg-chart-5", label: "handoff" },
  mcp_tools: { bar: "bg-chart-5", label: "mcp" },
  custom: { bar: "bg-chart-1", label: "custom" },
};

// Bookkeeping spans that only repeat what their children show.
const HIDDEN = new Set(["turn", "task"]);

type Row = { span: SpanRecord; depth: number };

export function TraceView({ spans, live = false }: { spans: SpanRecord[]; live?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => orderAsTree(spans.filter((span) => !HIDDEN.has(span.kind))), [spans]);

  if (rows.length === 0) {
    return (
      <p className="hatch border p-3 text-[11px] text-muted-foreground">
        {live ? "Spans appear here as each step finishes." : "No spans recorded."}
      </p>
    );
  }

  const start = Math.min(...rows.map((r) => r.span.startedAt));
  const end = Math.max(...rows.map((r) => r.span.endedAt));
  const total = Math.max(1, end - start);

  return (
    <div className="font-mono text-[11px]">
      <div className="mb-1 flex justify-between text-[10px] text-muted-foreground tabular">
        <span>0s</span>
        <span>{duration(start, end)}</span>
      </div>
      <ol className="space-y-px">
        {rows.map(({ span, depth }) => {
          const style = kindStyle[span.kind] ?? kindStyle.custom!;
          const left = ((span.startedAt - start) / total) * 100;
          const width = Math.max(0.6, ((span.endedAt - span.startedAt) / total) * 100);
          return (
            <li key={span.spanId}>
              <button
                onClick={() => setOpen(open === span.spanId ? null : span.spanId)}
                className="grid w-full grid-cols-[minmax(0,44%)_1fr] items-center gap-2 rounded-[3px] px-1 py-0.5 text-left hover:bg-muted/60"
              >
                <span className="flex min-w-0 items-center gap-1.5" style={{ paddingLeft: depth * 10 }}>
                  <span className={cn("w-11 shrink-0 text-[9.5px] uppercase", span.error ? "text-destructive" : "text-muted-foreground")}>
                    {style.label}
                  </span>
                  <span className={cn("truncate", span.error && "text-destructive")}>{span.name}</span>
                </span>
                <span className="relative h-3.5">
                  <span
                    className={cn("absolute top-0.5 h-2.5 rounded-[2px]", span.error ? "bg-destructive" : style.bar)}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                  <span
                    className="absolute top-0 text-[9.5px] text-muted-foreground tabular"
                    style={left + width > 75 ? { right: `${100 - left + 1}%` } : { left: `calc(${left + width}% + 4px)` }}
                  >
                    {duration(span.startedAt, span.endedAt)}
                  </span>
                </span>
              </button>
              {open === span.spanId && (
                <div className="py-1 pl-2">
                  <JsonBlock value={{ kind: span.kind, name: span.name, error: span.error, ...span.data }} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Depth-first order: each span followed by its children, sorted by start time.
function orderAsTree(spans: SpanRecord[]): Row[] {
  const ids = new Set(spans.map((s) => s.spanId));
  const children = new Map<string | null, SpanRecord[]>();
  for (const span of spans) {
    // A parent we hid (turn/task) or never received: attach to the root.
    const parent = span.parentId && ids.has(span.parentId) ? span.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), span]);
  }
  const rows: Row[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const span of (children.get(parent) ?? []).sort((a, b) => a.startedAt - b.startedAt)) {
      rows.push({ span, depth });
      walk(span.spanId, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}
