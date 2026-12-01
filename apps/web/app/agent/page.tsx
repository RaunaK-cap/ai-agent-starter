"use client";

import { ShieldCheck } from "lucide-react";
import { Panel } from "@/components/frame";
import { DataState, PageHeader } from "@/components/page";
import { agentMeta } from "@/components/chat/agent-meta";
import { insights } from "@/lib/api";
import { useData } from "@/lib/use-data";
import { cn } from "@/lib/utils";

// A live map of what the backend is running: model, agents, tools, guardrails, MCP, knowledge.
// Read from the backend itself (GET /meta), so it always matches the code.
export default function AgentSetupPage() {
  const meta = useData(insights.meta);
  const knowledge = useData(insights.knowledge);
  const setup = meta.data;

  return (
    <div>
      <PageHeader eyebrow="Build" title="Agent setup." rest="What the backend is running" onRefresh={meta.reload} loading={meta.loading} />
      <DataState loading={meta.loading} error={meta.error} empty={!setup} emptyText="No data.">
        {setup && (
          <div className="grid gap-5 p-4 sm:p-8 lg:grid-cols-2">
            <Panel title="Models">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
                <dt className="text-muted-foreground">Agents</dt>
                <dd>{setup.model}</dd>
                <dt className="text-muted-foreground">Guardrails & judge</dt>
                <dd>{setup.smallModel}</dd>
                <dt className="text-muted-foreground">OpenAI traces</dt>
                <dd>{setup.openaiTracing ? "on (platform.openai.com/traces)" : "off"}</dd>
                <dt className="text-muted-foreground">OpenTelemetry</dt>
                <dd>{setup.otel ? "exporting" : "off (set OTEL_EXPORTER_OTLP_ENDPOINT)"}</dd>
              </dl>
            </Panel>

            <Panel title="Agents" aside="src/agents">
              <ul className="space-y-1.5">
                {setup.agents.map((name) => {
                  const m = agentMeta(name);
                  const Icon = m.icon;
                  return (
                    <li key={name} className="flex items-center gap-2 text-[12px]">
                      <span className="grid size-5 place-items-center rounded-[4px] border">
                        <Icon className="size-3" />
                      </span>
                      {m.label}
                      <span className="text-[11px] text-muted-foreground">{name === setup.rootAgent ? "Main agent" : m.role}</span>
                    </li>
                  );
                })}
              </ul>
            </Panel>

            <Panel title="Tools" aside="src/tools" className="lg:col-span-2">
              <ul className="divide-y">
                {setup.tools.map((tool) => (
                  <li key={tool.name} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="w-40 shrink-0 text-[12px]">{tool.name}</span>
                    <span className="flex-1 text-[11.5px] text-muted-foreground">{tool.description}</span>
                    <span
                      className={cn(
                        "w-fit shrink-0 rounded-[4px] border px-1.5 text-[10.5px]",
                        tool.approval === "never" ? "text-muted-foreground" : "border-warn/40 text-warn",
                      )}
                    >
                      {tool.approval === "never" ? "auto" : `approval: ${tool.approval}`}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="Guardrails" aside="src/guardrails">
              <ul className="space-y-1.5">
                {setup.guardrails.map((name) => (
                  <li key={name} className="flex items-center gap-2 text-[12px]">
                    <ShieldCheck className="size-3.5 text-live" /> {name}
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="MCP servers" aside="MCP_SERVERS in .env">
              {setup.mcpServers.length === 0 ? (
                <p className="hatch border p-3 text-[11px] text-muted-foreground">None connected. See apps/agent/src/mcp/servers.ts.</p>
              ) : (
                <ul className="space-y-1 text-[12px]">
                  {setup.mcpServers.map((name) => (
                    <li key={name} className="flex items-center gap-2">
                      <span className="size-1.5 bg-live" /> {name}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Knowledge base" aside="bun run ingest" className="lg:col-span-2">
              {(knowledge.data ?? []).length === 0 ? (
                <p className="hatch border p-3 text-[11px] text-muted-foreground">
                  Empty. Put .md or .txt files in apps/agent/knowledge and run <code>bun run ingest</code>.
                </p>
              ) : (
                <ul className="space-y-1 text-[12px] tabular">
                  {knowledge.data!.map((doc) => (
                    <li key={doc.source} className="flex justify-between">
                      <span>{doc.source}</span>
                      <span className="text-muted-foreground">{doc.chunks} chunks</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}
      </DataState>
    </div>
  );
}
