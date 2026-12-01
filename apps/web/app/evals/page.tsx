"use client";

import { useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { DataState, PageHeader } from "@/components/page";
import { insights } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useData } from "@/lib/use-data";
import { cn } from "@/lib/utils";

// Results of `bun run eval`, newest first. Each row expands to show every test case.
export default function EvalsPage() {
  const { data, error, loading, reload } = useData(insights.evals);
  const runs = data ?? [];
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      <PageHeader eyebrow="Quality" title="Evals." rest="Tests for your agent" onRefresh={reload} loading={loading}>
        <p className="text-[11px] text-muted-foreground">
          Run <code className="bg-muted px-1">bun run eval</code> after changing prompts or tools. Cases live in{" "}
          <code className="bg-muted px-1">apps/agent/src/evals/cases.ts</code>.
        </p>
      </PageHeader>

      <DataState loading={loading} error={error} empty={runs.length === 0} emptyText="No eval runs yet. Run `bun run eval` in the terminal.">
        <ol className="divide-y border-b">
          {runs.map((run) => {
            const expanded = open === run.id;
            return (
              <li key={run.id}>
                <button
                  onClick={() => setOpen(expanded ? null : run.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 sm:px-8"
                >
                  <ChevronRight className={cn("size-3.5 text-muted-foreground transition-transform", expanded && "rotate-90")} />
                  <span className={cn("size-1.5", run.passed === run.total ? "bg-live" : run.passed / run.total >= 0.8 ? "bg-warn" : "bg-destructive")} />
                  <span className="text-[13px] font-medium tabular">
                    {run.passed}/{run.total} passed
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular">avg score {run.avgScore.toFixed(2)}</span>
                  <span className="hidden text-[11px] text-muted-foreground sm:inline">{run.model}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground">{timeAgo(run.createdAt)}</span>
                </button>
                {expanded && (
                  <ul className="space-y-3 bg-muted/20 px-4 py-3 sm:px-14">
                    {run.results.map((result) => (
                      <li key={result.name} className="border bg-card p-3">
                        <div className="flex items-center gap-2">
                          {result.passed ? <Check className="size-3.5 text-live" /> : <X className="size-3.5 text-destructive" />}
                          <span className="text-[12.5px] font-medium">{result.name}</span>
                          <span className="ml-auto text-[11px] text-muted-foreground tabular">
                            {result.score.toFixed(2)} · {(result.durationMs / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11.5px] text-muted-foreground">Q: {result.input}</p>
                        <p className="mt-1 line-clamp-3 text-[11.5px]">A: {result.output}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {result.checks.map((check) => (
                            <span
                              key={check.name}
                              className={cn(
                                "rounded-[4px] border px-1.5 text-[10.5px]",
                                check.passed ? "border-live/30 text-live" : "border-destructive/40 text-destructive",
                              )}
                            >
                              {check.name}
                            </span>
                          ))}
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted-foreground italic">{result.reason}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </DataState>
    </div>
  );
}
