"use client";

import Link from "next/link";
import { DataState, PageHeader } from "@/components/page";
import { insights } from "@/lib/api";
import { duration, timeAgo, tokens } from "@/lib/format";
import { useData } from "@/lib/use-data";
import { cn } from "@/lib/utils";

// Every agent run (one per message) with its totals. Click one to see the waterfall.
export default function TracesPage() {
  const { data, error, loading, reload } = useData(insights.traces);
  const rows = data ?? [];

  return (
    <div>
      <PageHeader eyebrow="Observability" title="Traces." rest="Every step the agent took" onRefresh={reload} loading={loading}>
        <p className="text-[11px] text-muted-foreground">
          One trace per message. Saved in Postgres by <code>observability/tracing.ts</code>; also sent to OpenTelemetry when configured.
        </p>
      </PageHeader>

      <DataState loading={loading} error={error} empty={rows.length === 0} emptyText="No traces yet. Start a chat.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[12px] tabular">
            <thead className="border-b text-[10.5px] tracking-[0.1em] text-muted-foreground uppercase">
              <tr className="text-left">
                <th className="px-4 py-2 font-normal sm:px-8">Message</th>
                <th className="px-2 py-2 text-right font-normal">Time</th>
                <th className="px-2 py-2 text-right font-normal">Model calls</th>
                <th className="px-2 py-2 text-right font-normal">Tools</th>
                <th className="px-2 py-2 text-right font-normal">Tokens</th>
                <th className="px-4 py-2 text-right font-normal sm:px-8">When</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.traceId} className="hover:bg-muted/50">
                  <td className="max-w-0 px-4 py-2 sm:px-8">
                    <Link href={`/traces/${row.traceId}`} className="flex items-center gap-2">
                      <span className={cn("size-1.5 shrink-0", row.errors ? "bg-destructive" : "bg-live")} />
                      <span className="truncate">{row.question ?? (row.runId ? row.runId : "eval / script run")}</span>
                    </Link>
                  </td>
                  <td className="px-2 text-right">{duration(row.startedAt, row.endedAt)}</td>
                  <td className="px-2 text-right">{row.modelCalls}</td>
                  <td className="px-2 text-right">{row.tools}</td>
                  <td className="px-2 text-right">{tokens(row.inputTokens + row.outputTokens)}</td>
                  <td className="px-4 text-right text-muted-foreground sm:px-8">{timeAgo(row.startedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
    </div>
  );
}
