// A SUB-AGENT used as a tool ("agents as tools" pattern).
// The main agent calls it like a tool with a task, it works with its own tools and instructions,
// and returns its answer to the main agent, which stays in charge of the conversation.

import { Agent } from "@openai/agents";
import type { AgentContext } from "../runs/context";
import { researcherTools } from "../tools";
import { STYLE } from "./style";

export const researcher = new Agent<AgentContext>({
  name: "researcher",
  handoffDescription: "Researches a topic using the knowledge base and the web, and returns facts with sources.",
  instructions: `You are a careful researcher. You get one research task.
1. Search the knowledge base first (search_knowledge).
2. If that is not enough and the task mentions a link or public facts, read web pages (fetch_url).
3. Return a short answer with the facts you found and where each came from (file name or URL).
Never invent sources. If you found nothing, say so.` + STYLE,
  tools: researcherTools,
});
