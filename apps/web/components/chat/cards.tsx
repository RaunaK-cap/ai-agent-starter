// The cards that appear in the chat thread besides agent turns.

import { ShieldAlert, Sparkles, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Guardrail } from "@/lib/run-view";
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
    <div className="user-message flex justify-end">
      <p className="max-w-[85%] rounded-[8px] border border-line-2 bg-card px-3.5 py-2 text-[12px] whitespace-pre-wrap shadow-[0_8px_24px_-18px_rgb(0_0_0/0.4)]">
        {text}
      </p>
    </div>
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
