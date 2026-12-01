// Wires the agent team together for one run.
//
// Two ways agents work together (the SDK supports both):
//   1. Agents as tools: the main agent calls a sub-agent like a tool and gets its answer back.
//      -> SUB_AGENTS below (researcher)
//   2. Handoffs: the main agent transfers the conversation to a specialist, who answers the user.
//      -> HANDOFFS below (writer)
//
// Add an agent: create src/agents/my-agent.ts (copy researcher.ts), then add it to one list here.

import type { Agent, RunConfig, RunStreamEvent } from "@openai/agents";
import type { AgentContext } from "../runs/context";
import { mcpServers } from "../mcp/servers";
import { assistant } from "./assistant";
import { researcher } from "./researcher";
import { writer } from "./writer";

export const ROOT_AGENT = assistant.name;

const SUB_AGENTS: Agent<AgentContext, any>[] = [researcher];
const HANDOFFS: Agent<AgentContext, any>[] = [writer];

// The UI shows a sub-agent call as "researcher started", not as a tool call. This tells it apart.
export function isSubAgentTool(toolName: string) {
  return SUB_AGENTS.some((agent) => agent.name === toolName);
}

export const agentNames = [assistant, ...SUB_AGENTS, ...HANDOFFS].map((agent) => agent.name);

type OnSubAgentEvent = (agent: string, event: RunStreamEvent) => void;

// Built per run, so each run's sub-agent events reach that run's dashboard stream.
export function buildTeam(onSubAgentEvent: OnSubAgentEvent, llm: Partial<RunConfig>) {
  const subAgentTools = SUB_AGENTS.map((agent) =>
    agent.asTool({
      toolName: agent.name,
      toolDescription: agent.handoffDescription,
      onStream: ({ event }) => onSubAgentEvent(agent.name, event),
      runConfig: llm, // same model settings as the main agent
    }),
  );

  // Handoff targets get the MCP tools too.
  const handoffs = HANDOFFS.map((agent) => agent.clone({ mcpServers: mcpServers() }));

  const root = assistant.clone({
    tools: [...assistant.tools, ...subAgentTools],
    handoffs,
    mcpServers: mcpServers(),
  });
  return root;
}
