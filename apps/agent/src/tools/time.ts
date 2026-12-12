// Models don't know today's date. A tiny tool fixes that.

import { defineTool, z } from "./helpers";

const ZONES: Record<string, string> = { tokyo: "Asia/Tokyo", london: "Europe/London", paris: "Europe/Paris", "new york": "America/New_York", delhi: "Asia/Kolkata", mumbai: "Asia/Kolkata", sydney: "Australia/Sydney" };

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
      local: now.toLocaleString("en-GB", { timeZone: timeZone ?? undefined, dateStyle: "full", timeStyle: "short" }),
      timeZone: timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  },
  mock: {
    when: /\btime\b|\bdate\b|\btoday\b/i,
    input: (message) => ({ timeZone: Object.entries(ZONES).find(([city]) => message.toLowerCase().includes(city))?.[1] ?? null }),
  },
});
