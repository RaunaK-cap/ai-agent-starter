"use client";

import { useState } from "react";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ComposerTools } from "./composer-tools";
import { RotatingPlaceholder, type PlaceholderLine } from "./rotating-placeholder";

// The message box at the bottom of a chat (and on the new-chat page).
export function ChatInput({
  onSend,
  disabled = false,
  placeholder,
  hint,
}: {
  onSend: (text: string) => Promise<unknown>;
  disabled?: boolean;
  // One string, or several lines that take turns (fading in and out).
  placeholder: string | PlaceholderLine[];
  hint?: string;
}) {
  const rotating = Array.isArray(placeholder);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    const value = text.trim();
    if (!value || sending || disabled) return;
    setSending(true);
    try {
      await onSend(value);
      setText("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send");
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      className="composer relative rounded-[8px] border border-line-2 bg-card shadow-[0_18px_40px_-28px_rgb(0_0_0/0.35)] focus-within:border-foreground/40"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <Textarea
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            send();
          }
        }}
        placeholder={rotating ? undefined : placeholder}
        aria-label="Message"
        className={`max-h-48 ${rotating ? "min-h-28 sm:min-h-24" : "min-h-20"} resize-none border-0 bg-transparent px-3.5 pt-3 pb-10 text-[12px] shadow-none focus-visible:ring-0 md:text-[12px] dark:bg-transparent`}
      />
      {rotating && !text && <RotatingPlaceholder lines={placeholder} />}
      <div className="absolute right-2 bottom-2 left-3.5 flex items-center justify-between gap-2">
        <ComposerTools
          disabled={disabled}
          onAdd={(added) => setText((current) => (current ? `${current.trimEnd()} ${added}` : added))}
          className="hidden shark:flex"
        />
        <span className="truncate text-[10px] text-muted-foreground shark:hidden">{hint ?? "↵ send · ⇧↵ new line"}</span>
        <span className="ml-auto hidden gap-6 pr-1 font-mono text-[10px] whitespace-nowrap text-muted-foreground/80 sm:shark:flex">
          <span>↵ send</span>
          <span>⇧↵ newline</span>
        </span>
        <Button type="submit" size="icon-sm" disabled={!text.trim() || sending || disabled} aria-label="Send">
          <ArrowUp className="shark:hidden" />
          <ArrowUpRight className="hidden shark:block" strokeWidth={1.5} />
        </Button>
      </div>
    </form>
  );
}
