"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Panel } from "@/components/frame";
import { DataState, PageHeader } from "@/components/page";
import { TraceView } from "@/components/trace-view";
import { insights } from "@/lib/api";
import { duration, tokens } from "@/lib/format";
import { useData } from "@/lib/use-data";

export function TraceDetail({ id }: { id: string }) {
  const load = useCallback(() => insights.trace(id), [id]);
  const { data, error, loading, reload } = useData(load);
  const spans = data ?? [];

  const models = spans.filter((s) => s.kind === "response" || s.kind === "generation");
  const input = models.reduce((sum, s) => sum + Number(s.data?.input_tokens ?? 0), 0);
  const output = models.reduce((sum, s) => sum + Number(s.data?.output_tokens ?? 0), 0);
  const start = Math.min(...spans.map((s) => s.startedAt));
  const end = Math.max(...spans.map((s) => s.endedAt));

  return (
    <div>
      <PageHeader eyebrow="Trace" title={id.replace(/^trace_/, "").slice(0, 12) + "…"} onRefresh={reload} loading={loading}>
        {spans.length > 0 && (
          <p className="flex flex-wrap gap-x-4 text-[11px] text-muted-foreground tabular">
            <span>{duration(start, end)} total</span>
            <span>{models.length} model calls</span>
            <span>{spans.filter((s) => s.kind === "function").length} tool calls</span>
            <span>{tokens(input)} in · {tokens(output)} out</span>
            <Link href="/traces" className="ml-auto hover:text-foreground">← all traces</Link>
          </p>
        )}
      </PageHeader>
      <DataState loading={loading} error={error} empty={spans.length === 0} emptyText="This trace has no spans.">
        <div className="p-4 sm:p-8">
          <Panel title="Waterfall" aside="click a row for details">
            <TraceView spans={spans} />
          </Panel>
        </div>
      </DataState>
    </div>
  );
}
