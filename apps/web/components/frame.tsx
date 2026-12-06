// The visual language of the dashboard:
// hairline frames with "+" corner marks, small uppercase eyebrows, and two-tone titles.

import { cn } from "@/lib/utils";

// Draws "+" marks on the top corners of the nearest `relative` parent.
export function CornerMarks({ bottom = false }: { bottom?: boolean }) {
  return (
    <>
      <Plus className="-top-[5px] -left-[5px]" />
      <Plus className="-top-[5px] -right-[5px]" />
      {bottom && <Plus className="-bottom-[5px] -left-[5px]" />}
      {bottom && <Plus className="-right-[5px] -bottom-[5px]" />}
    </>
  );
}

function Plus({ className }: { className: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 9 9"
      className={cn("pointer-events-none absolute z-10 size-[9px] text-muted-foreground", className)}
    >
      <path d="M4.5 0v9M0 4.5h9" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("inline-flex items-center gap-2 text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase", className)}>
      <span className="size-1.5 bg-foreground" />
      {children}
    </p>
  );
}

// <Title lead="What should the agent do?" rest="Watch it work." />
export function Title({ lead, rest, className }: { lead: string; rest?: string; className?: string }) {
  return (
    <h1 className={cn("text-2xl font-medium tracking-tight text-balance sm:text-3xl", className)}>
      {lead} {rest && <span className="text-muted-foreground">{rest}</span>}
    </h1>
  );
}
