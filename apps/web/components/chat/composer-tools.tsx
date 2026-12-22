"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// The + and mic buttons in the Shark theme's message box. Both just add text to the message:
// + pastes in a text file, mic types what you say (the browser's own speech recognition).

const MAX_FILE_CHARS = 15_000; // the backend accepts 20,000 characters per message

// TypeScript doesn't ship types for this browser API yet.
type Recognition = {
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function ComposerTools({ onAdd, disabled, className }: { onAdd: (text: string) => void; disabled?: boolean; className?: string }) {
  const file = useRef<HTMLInputElement>(null);
  const recognition = useRef<Recognition>(null);
  const [listening, setListening] = useState(false);

  useEffect(() => () => recognition.current?.abort(), []);

  async function addFile(picked?: File) {
    if (!picked) return;
    const text = await picked.text();
    if (text.includes("\0")) return toast.error("Only text files can be added");
    if (text.length > MAX_FILE_CHARS) return toast.error("That file is too long for one message");
    onAdd(`${picked.name}:\n${text}`);
  }

  function toggleMic() {
    if (listening) return recognition.current?.stop();
    const speech = window as unknown as SpeechWindow;
    const Speech = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
    if (!Speech) return toast.error("This browser can't turn speech into text");
    const session = new Speech();
    session.lang = navigator.language;
    session.onresult = (event) => onAdd(Array.from(event.results, (result) => result[0].transcript).join(" "));
    session.onerror = (event) => {
      if (event.error !== "aborted" && event.error !== "no-speech") toast.error("Could not use the microphone");
    };
    session.onend = () => setListening(false);
    recognition.current = session;
    session.start();
    setListening(true);
  }

  const button = "grid size-7 place-items-center rounded-md transition-colors hover:bg-foreground/5 disabled:opacity-40";
  return (
    <div className={cn("items-center gap-2 text-ink-2", className)}>
      <input
        ref={file}
        type="file"
        hidden
        onChange={(event) => {
          addFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button type="button" disabled={disabled} className={button} aria-label="Add a text file" title="Add a text file" onClick={() => file.current?.click()}>
        <Plus className="size-[17px]" strokeWidth={1.6} />
      </button>
      <button
        type="button"
        disabled={disabled}
        className={cn(button, listening && "animate-pulse bg-foreground/10 text-destructive")}
        aria-label="Dictate"
        aria-pressed={listening}
        title="Dictate"
        onClick={toggleMic}
      >
        <Mic className="size-4" strokeWidth={1.6} />
      </button>
    </div>
  );
}
