"use client";

import { useEffect, useRef, useState } from "react";
import { Check, PanelRight, X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SharkField } from "@/components/shark-field";
import { StatusBadge } from "@/components/status-badge";
import { toast } from "sonner";
import { retryRun, stopRun, sendMessage } from "@/lib/api";
import { humanize } from "@/lib/format";
import { useRunStream, type StreamState } from "@/lib/use-run-stream";
import type { ThreadItem } from "@/lib/run-view";
import { cn } from "@/lib/utils";
import { AgentTurnItem } from "./agent-turn";
import { ApprovalCard } from "./approval-card";
import { ErrorCard, GuardrailCard, SummaryCard, UserMessage } from "./cards";
import { ChatInput } from "./chat-input";
import { LogView } from "./log-view";
import { WorkingBar } from "./working-bar";

export function ChatScreen({ id }: { id: string }) {
  const { view, state, events } = useRunStream(id);
  const [logsOpen, setLogsOpen] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const busy = view.status === "running" || view.status === "waiting_approval";
  const scroll = useAutoScroll(id);
  // Show "working" the moment a follow-up is sent, before the backend's first event arrives.
  const [sentAt, setSentAt] = useState<number>();
  useEffect(() => setSentAt(undefined), [events.length]);
  const activity = view.activity ?? (sentAt ? { agent: "assistant", since: sentAt } : undefined);

  function toggleLogs() {
    // Wide screens: show/hide the column. Smaller screens: open it as a slide-over.
    if (window.matchMedia("(min-width: 1280px)").matches) setLogsOpen(!logsOpen);
    else setSheetOpen(true);
  }

  return (
    <div className="flex min-h-0 flex-1">
      <div className="chat-backdrop relative flex min-w-0 flex-1 flex-col">
        <SharkField className="-z-10" />
        <header className="flex h-11 shrink-0 items-center gap-3 border-b px-4">
          <h1 className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{view.question || "Loading…"}</h1>
          <StatusBadge status={view.status} className="hidden sm:inline-flex" />
          <StreamDot state={state} />
          {busy && view.question && (
            <button className="rounded border px-2 py-1 text-xs hover:bg-muted" onClick={() => stopRun(id).catch(error => toast.error(error.message))}>Stop</button>
          )}
          {(view.status === "stopped" || view.status === "failed") && (
            <button className="rounded border px-2 py-1 text-xs hover:bg-muted" onClick={() => retryRun(id).catch(error => toast.error(error.message))}>Retry</button>
          )}
          <button
            onClick={toggleLogs}
            className="grid size-7 place-items-center rounded-[5px] text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Toggle event log"
          >
            <PanelRight className="size-4" />
          </button>
        </header>

        <div ref={scroll.ref} className="min-h-0 flex-1 overflow-y-auto">
          <div className="chat-thread mx-auto max-w-3xl space-y-5 px-4 py-6">
            {view.items.map((item) => (
              <ThreadRow key={item.id} item={item} runId={id} live={busy} />
            ))}
            <WorkingBar activity={activity} waiting={view.status === "waiting_approval"} />
          </div>
        </div>

        <div className="shrink-0 px-4 pb-4">
          <div className="mx-auto max-w-3xl">
            <ChatInput
              disabled={busy}
              placeholder={busy ? "The agent is working…" : "Ask a follow-up. The agent remembers this chat."}
              hint={`${view.toolCount} tool calls · ↵ send`}
              onSend={(text) => {
                setSentAt(Date.now());
                scroll.follow();
                return sendMessage(id, text);
              }}
            />
          </div>
        </div>
      </div>

      {/* Right panel: the raw events the backend streamed (great for learning and debugging). */}
      {logsOpen && (
        <aside className="hidden w-[380px] shrink-0 flex-col border-l bg-card/40 xl:flex">
          <LogsHeader count={events.length} />
          <LogView events={events} />
        </aside>
      )}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-[min(380px,100vw)] p-0">
          <SheetTitle className="sr-only">Event log</SheetTitle>
          <LogsHeader count={events.length} />
          <LogView events={events} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ThreadRow({ item, runId, live }: { item: ThreadItem; runId: string; live: boolean }) {
  switch (item.kind) {
    case "user":
      return <UserMessage text={item.text} />;
    case "agent":
      return <AgentTurnItem turn={item.turn} live={live} />;
    case "approval":
      if (item.approval.cancelled) return <p className="ml-9 text-xs text-muted-foreground">Approval cancelled</p>;
      if (item.approval.approved === undefined) return <ApprovalCard runId={runId} approval={item.approval} />;
      return <ResolvedApproval tool={item.approval.tool} approved={item.approval.approved} />;
    case "guardrail":
      return <GuardrailCard guardrail={item.guardrail} />;
    case "summary":
      return <SummaryCard text={item.text} />;
    case "error":
      return <ErrorCard text={item.text} />;
  }
}

// After a human answers, the big approval card becomes one quiet line.
function ResolvedApproval({ tool, approved }: { tool: string; approved: boolean }) {
  return (
    <p className={cn("ml-9 flex items-center gap-2 text-[11px]", approved ? "text-live" : "text-destructive")}>
      {approved ? <Check className="size-3" /> : <X className="size-3" />}
      You {approved ? "approved" : "rejected"} {humanize(tool).toLowerCase()}
    </p>
  );
}

function LogsHeader({ count }: { count: number }) {
  return (
    <div className="flex h-11 shrink-0 items-center border-b px-4 text-[11px] tracking-[0.12em] uppercase">
      Event log <span className="ml-1.5 text-muted-foreground tabular">{count}</span>
    </div>
  );
}

function StreamDot({ state }: { state: StreamState }) {
  const label = { connecting: "connecting", live: "live", reconnecting: "reconnecting" }[state];
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className={cn("size-1.5", state === "live" ? "bg-live" : "animate-pulse bg-warn")} />
      {label}
    </span>
  );
}

// Follows the newest message while you are at the bottom. Scroll up to read and it stops following;
// scroll back down (or send a message) and it follows again. Watching the content's size also catches
// streaming text and tool rows, not just new events.
function useAutoScroll(resetKey: string) {
  const ref = useRef<HTMLDivElement>(null);
  const follow = useRef(true);

  useEffect(() => {
    const element = ref.current;
    const content = element?.firstElementChild;
    if (!element || !content) return;
    follow.current = true;
    const toBottom = () => {
      if (follow.current) element.scrollTop = element.scrollHeight;
    };
    const onScroll = () => {
      follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
    };
    const observer = new ResizeObserver(toBottom);
    observer.observe(content);
    element.addEventListener("scroll", onScroll, { passive: true });
    toBottom();
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", onScroll);
    };
  }, [resetKey]);

  return { ref, follow: () => (follow.current = true) };
}
