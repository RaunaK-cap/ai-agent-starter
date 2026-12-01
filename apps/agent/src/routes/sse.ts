// Server-Sent Events: a normal HTTP response that never ends; the server writes
// "data: {...}\n\n" each time something happens. The browser's EventSource reads it
// and reconnects by itself, sending Last-Event-ID so we can resume where it stopped.
// Simpler than WebSockets when data only flows server -> browser.

import type { Request, Response } from "express";

export function openSse(req: Request, res: Response) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // stop nginx-style proxies from buffering the stream
  });
  res.flushHeaders();

  // Comment lines keep proxies and load balancers from closing an idle connection.
  const keepAlive = setInterval(() => res.write(": ping\n\n"), 15_000);
  req.on("close", () => clearInterval(keepAlive));

  return {
    send(data: unknown, id?: number) {
      if (id !== undefined) res.write(`id: ${id}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    },
    onClose(fn: () => void) {
      req.on("close", fn);
    },
  };
}
