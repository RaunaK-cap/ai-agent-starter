// The cards that appear in the chat thread besides agent turns.

import { ArrowRightLeft, BookOpen, ShieldAlert, Sparkles, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Guardrail, Retrieval } from "@/lib/run-view";
import { agentMeta } from "./agent-meta";
import { Markdown } from "./markdown";

function CardShell({
  label,
  icon,
  aside,
  children,
  className,
}: {
  label: string;
  icon: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("ml-9 max-w-xl rounded-[5px] border bg-card", className)}>
      <div className="flex items-center gap-2 border-b px-3 py-1.5">
        {icon}
        <span className="text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">{label}</span>
        {aside && <span className="ml-auto truncate text-[11px] text-muted-foreground">{aside}</span>}
      </div>
      <div className="px-3 py-2.5">{children}</div>
    </div>
  );
}

export function UserMessage({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-[8px] border border-line-2 bg-card px-3.5 py-2 text-[13px] whitespace-pre-wrap shadow-[0_8px_24px_-18px_rgb(0_0_0/0.4)]">
        {text}
      </p>
    </div>
  );
}

// What the knowledge search found, with match scores: shows RAG actually working.
export function RetrievalCard({ retrieval }: { retrieval: Retrieval }) {
  return (
    <CardShell
      label="Knowledge search"
      icon={<BookOpen className="size-3 text-chart-2" />}
      aside={`${retrieval.hits.length} passage${retrieval.hits.length === 1 ? "" : "s"}`}
    >
      <p className="mb-2 text-[11.5px] text-muted-foreground">“{retrieval.query}”</p>
      {retrieval.hits.length === 0 ? (
        <p className="hatch border p-2 text-[11px] text-muted-foreground">No matches. Is the knowledge base ingested?</p>
      ) : (
        <ul className="space-y-2">
          {retrieval.hits.map((hit, index) => (
            <li key={index} className="space-y-1">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="truncate">{hit.source}</span>
                <div className="ml-auto h-1 w-16 bg-muted">
                  <div className="h-full bg-chart-2" style={{ width: `${Math.max(0, Math.min(1, hit.score)) * 100}%` }} />
                </div>
                <span className="w-9 text-right text-muted-foreground tabular">{hit.score.toFixed(2)}</span>
              </div>
              <p className="line-clamp-2 text-[11px] text-muted-foreground">{hit.text}</p>
            </li>
          ))}
        </ul>
      )}
    </CardShell>
  );
}

export function GuardrailCard({ guardrail }: { guardrail: Guardrail }) {
  return (
    <CardShell
      label={`Guardrail · ${guardrail.stage}`}
      icon={<ShieldAlert className="size-3 text-destructive" />}
      aside={guardrail.guardrail}
      className="border-destructive/40"
    >
      <p className="text-[12px]">{guardrail.message}</p>
    </CardShell>
  );
}

export function HandoffLine({ from, to }: { from: string; to: string }) {
  return (
    <p className="ml-9 flex items-center gap-2 text-[11px] text-muted-foreground">
      <ArrowRightLeft className="size-3 text-chart-5" />
      {agentMeta(from).label} handed the conversation to <span className="text-foreground">{agentMeta(to).label}</span>
    </p>
  );
}

export function SummaryCard({ text }: { text: string }) {
  return (
    <CardShell label="Answer" icon={<Sparkles className="size-3 text-live" />} className="border-line-2">
      <Markdown text={text} />
    </CardShell>
  );
}

export function ErrorCard({ text }: { text: string }) {
  return (
    <CardShell label="Run failed" icon={<TriangleAlert className="size-3 text-destructive" />} className="border-destructive/40">
      <p className="text-[12px] text-muted-foreground">{text}</p>
    </CardShell>
  );
}
