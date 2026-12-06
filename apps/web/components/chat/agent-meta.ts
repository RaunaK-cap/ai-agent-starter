// How each agent looks in the dashboard. Add an entry when you add an agent;
// unknown agents still work and get the default look.

import { Bot, Sparkles, type LucideIcon } from "lucide-react";

type Meta = { label: string; icon: LucideIcon; role: string };

const known: Record<string, Meta> = {
  assistant: { label: "Assistant", icon: Sparkles, role: "Main agent" },
};

export function agentMeta(name: string): Meta {
  return known[name] ?? { label: name.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase()), icon: Bot, role: "Agent" };
}
