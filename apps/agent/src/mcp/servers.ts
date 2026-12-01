// MCP (Model Context Protocol) = ready-made tool servers. Instead of writing a GitHub or Notion
// tool yourself, you connect an MCP server and the agent gets all its tools at once.
//
// Two kinds:
//   stdio -> a local program the backend starts, e.g. npx -y @modelcontextprotocol/server-filesystem ./
//   http  -> a remote server at a URL (Streamable HTTP), e.g. https://mcp.example.com/mcp
//
// Configure with MCP_SERVERS in .env (JSON array), for example:
//   MCP_SERVERS=[{"name":"files","command":"npx -y @modelcontextprotocol/server-filesystem ./knowledge"}]
//   MCP_SERVERS=[{"name":"docs","url":"https://gitmcp.io/openai/openai-agents-js"}]

import { MCPServerStdio, MCPServerStreamableHttp, type MCPServer } from "@openai/agents";
import { z } from "zod";
import { config } from "../config";

const serverSchema = z.union([
  z.object({ name: z.string(), command: z.string() }),
  z.object({ name: z.string(), url: z.string().url(), headers: z.record(z.string(), z.string()).optional() }),
]);

let connected: MCPServer[] = [];

// Called once at startup. A server that fails to connect is skipped, not fatal.
export async function connectMcpServers(): Promise<MCPServer[]> {
  if (!config.MCP_SERVERS) return [];
  const list = z.array(serverSchema).parse(JSON.parse(config.MCP_SERVERS));

  for (const entry of list) {
    const server =
      "command" in entry
        ? new MCPServerStdio({ name: entry.name, fullCommand: entry.command, cacheToolsList: true })
        : new MCPServerStreamableHttp({
            name: entry.name,
            url: entry.url,
            cacheToolsList: true,
            requestInit: entry.headers ? { headers: entry.headers } : undefined,
          });
    try {
      await server.connect();
      connected.push(server);
      console.log(`MCP: connected ${entry.name}`);
    } catch (error) {
      console.warn(`MCP: could not connect ${entry.name}:`, error instanceof Error ? error.message : error);
    }
  }
  return connected;
}

export function mcpServers() {
  return connected;
}

export async function closeMcpServers() {
  await Promise.all(connected.map((server) => server.close().catch(() => {})));
  connected = [];
}
