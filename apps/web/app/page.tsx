"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChatInput } from "@/components/chat/chat-input";
import { DotField } from "@/components/dot-field";
import { CornerMarks, Title } from "@/components/frame";
import { startRun } from "@/lib/api";
import { appConfig } from "@/lib/app-config";

export default function NewChatPage() {
  const router = useRouter();

  async function start(question: string) {
    const { runId } = await startRun(question);
    router.push(`/runs/${runId}`);
  }

  return (
    <div className="relative flex flex-1 items-center justify-center px-5 py-10">
      <DotField className="pointer-events-none absolute inset-0 size-full text-muted-foreground/25 [mask-image:radial-gradient(ellipse_at_center,transparent_25%,black_95%)]" />
      <div className="relative w-full max-w-2xl">
        <div className="mb-7 flex flex-col items-center gap-4 text-center">
          <span aria-hidden className="relative grid size-10 place-items-center border border-line-2 bg-card text-xl text-brand">
            <CornerMarks bottom />
            {appConfig.logo}
          </span>
          <Title lead={appConfig.greeting} />
        </div>

        <ChatInput placeholder={appConfig.placeholder} onSend={start} />

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {appConfig.suggestions.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => start(text).catch((error) => toast.error(error.message))}
              className="w-full rounded-[5px] border bg-card px-3 py-2.5 text-center text-xs text-ink-2 sm:w-auto sm:py-2 transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
