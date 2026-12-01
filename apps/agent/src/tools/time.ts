// Models don't know today's date. A tiny tool fixes that.

import { z } from "zod";
import { defineTool } from "./helpers";

export const currentTime = defineTool({
  name: "get_current_time",
  description: "Get the current date and time, optionally in a given time zone.",
  parameters: z.object({
    timeZone: z.string().nullable().describe("IANA zone like Asia/Kolkata or Europe/London. null = server time"),
  }),
  run: ({ timeZone }) => {
    const now = new Date();
    return {
      iso: now.toISOString(),
      local: now.toLocaleString("en-GB", { timeZone: timeZone ?? undefined, dateStyle: "full", timeStyle: "long" }),
      timeZone: timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  },
});
