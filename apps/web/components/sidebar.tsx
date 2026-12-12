"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, Plus, X } from "lucide-react";
import { getHealth } from "@/lib/api";
import { appConfig } from "@/lib/app-config";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";
import { useRuns } from "@/lib/use-runs";
import { ThemeToggle } from "@/components/theme-toggle";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

// Desktop: a fixed column on the left. Mobile: a slim top bar with a menu that opens the same sidebar.
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden bg-card/50">
      <aside className={cn("hidden shrink-0 md:flex", collapsed ? "w-12 flex-col items-center gap-2 pt-3" : "w-60")}>
        {collapsed ? (
          <>
            <button aria-label="Open sidebar" title="Open sidebar" onClick={() => setCollapsed(false)} className="grid size-8 place-items-center rounded-md hover:bg-muted">
              <PanelLeftOpen className="size-4" />
            </button>
            <Link href="/" aria-label="New chat" title="New chat" className="grid size-8 place-items-center rounded-md hover:bg-muted">
              <Plus className="size-4" />
            </Link>
          </>
        ) : (
          <SidebarContent closeButton={
            <button aria-label="Close sidebar" title="Close sidebar" onClick={() => setCollapsed(true)} className="grid size-8 place-items-center rounded-md hover:bg-muted">
              <PanelLeftClose className="size-4" />
            </button>
          } />
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileBar />
        <main className="m-1.5 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border bg-background md:m-2 md:ml-0">{children}</main>
      </div>
    </div>
  );
}

function MobileBar() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b bg-background/80 px-2 backdrop-blur md:hidden">
      <div className="flex items-center gap-1">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="grid size-9 place-items-center rounded-[5px] active:bg-muted" aria-label="Open menu">
            <Menu className="size-4" />
          </SheetTrigger>
          <SheetContent side="left" showCloseButton={false} className="gap-0 p-0 data-[side=left]:w-[min(18rem,85vw)]">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SidebarContent
              onNavigate={close}
              closeButton={
                <SheetClose className="grid size-8 place-items-center rounded-[5px] active:bg-muted" aria-label="Close menu">
                  <X className="size-4" />
                </SheetClose>
              }
            />
          </SheetContent>
        </Sheet>
        <Logo />
      </div>
      <Link href="/" aria-label="New chat" className="grid size-9 place-items-center rounded-[5px] active:bg-muted">
        <Plus className="size-4" />
      </Link>
    </div>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-medium">
      <svg aria-hidden viewBox="0 0 16 16" className="size-4">
        <rect x="1" y="1" width="14" height="14" rx="3" fill="currentColor" />
        <circle cx="5.5" cy="8" r="1.4" fill="var(--background)" />
        <circle cx="10.5" cy="8" r="1.4" fill="var(--background)" />
        <path d="M5.5 8h5" stroke="var(--background)" strokeWidth="1.1" />
      </svg>
      {appConfig.name.toLowerCase()}
    </Link>
  );
}

// onNavigate: called when a link is tapped (the mobile menu uses it to close itself).
function SidebarContent({ onNavigate, closeButton }: { onNavigate?: () => void; closeButton?: React.ReactNode }) {
  const pathname = usePathname();
  const { runs, error } = useRuns();
  const [model, setModel] = useState("OpenAI Agents SDK");

  useEffect(() => {
    getHealth().then(info => setModel(info.mock ? "Mock mode" : info.model)).catch(() => {});
  }, []);

  return (
    <div className="flex h-full w-full flex-col" onClick={(event) => (event.target as HTMLElement).closest("a") && onNavigate?.()}>
      <div className="flex h-12 items-center justify-between border-b px-4">
        <Logo />
        {closeButton}
      </div>

      <div className="flex items-center justify-between px-3 pt-2">
        <span className="pl-1 text-[10px] tracking-widest text-muted-foreground uppercase">Theme</span>
        <ThemeToggle />
      </div>
      <div className="p-3">
        <Link
          href="/"
          className="flex h-8 items-center gap-2 rounded-[5px] border border-line-2 bg-background px-2.5 text-[12px] transition-colors hover:border-foreground/40"
        >
          <Plus className="size-3.5" /> New chat
        </Link>
      </div>

      <SidebarLabel>Chats</SidebarLabel>
      <nav className="min-h-0 flex-1 overflow-y-auto px-2">
        {error && <p className="hatch mx-2 border p-2 text-[11px] text-muted-foreground">Backend offline (port 4000).</p>}
        {runs?.length === 0 && <p className="px-2 py-1 text-[11px] text-muted-foreground">No chats yet.</p>}
        {runs?.map((run) => {
          const active = pathname === `/runs/${run.id}`;
          const busy = run.status === "running" || run.status === "waiting_approval";
          return (
            <Link
              key={run.id}
              href={`/runs/${run.id}`}
              className={cn("group flex items-start gap-2 rounded-[5px] px-2 py-1.5 transition-colors hover:bg-muted", active && "bg-muted")}
            >
              <span
                className={cn(
                  "mt-[7px] size-1.5 shrink-0",
                  run.status === "waiting_approval" ? "animate-pulse bg-warn" : busy ? "animate-pulse bg-live" : "bg-line-2",
                  run.status === "failed" && "bg-destructive",
                )}
              />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[12px]", !active && "text-ink-2")}>{run.question}</span>
                <span className="text-[10.5px] text-muted-foreground tabular">{timeAgo(run.createdAt)}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center justify-between border-t px-4 py-2">
        <span className="text-[10.5px] text-muted-foreground">{model}</span>
      </div>
    </div>
  );
}

function SidebarLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1.5 flex items-center gap-2 px-4 text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
      <span className="size-1 bg-foreground" />
      {children}
    </p>
  );
}
