"use client";

import { useRouter } from "next/navigation";
import { ChatInput } from "@/components/chat/chat-input";
import { DotField } from "@/components/dot-field";
import { SharkField } from "@/components/shark-field";
import { startRun } from "@/lib/api";
import { appConfig, sharkGreeting } from "@/lib/app-config";

export default function NewChatPage() {
  const router = useRouter();

  async function start(question: string) {
    const { runId } = await startRun(question);
    router.push(`/runs/${runId}`);
  }

  return (
    <div className="chat-backdrop relative flex flex-1 items-center justify-center px-5 py-10">
      <DotField className="pointer-events-none absolute inset-0 size-full text-muted-foreground/25 [mask-image:radial-gradient(ellipse_at_center,transparent_25%,black_95%)]" />
      <SharkField />
      <div className="chat-welcome relative w-full max-w-xl">
        <h1 className="mb-5 text-center text-xl font-medium tracking-tight text-balance sm:text-2xl">
          <span className="shark:hidden">{appConfig.greeting}</span>
          <span className="hidden shark:inline">{sharkGreeting}</span>
        </h1>
        <ChatInput placeholder={appConfig.placeholder} onSend={start} />
      </div>
    </div>
  );
}
