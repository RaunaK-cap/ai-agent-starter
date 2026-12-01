# Agent Kit

A starter for building AI agents with the **OpenAI Agents SDK**. It includes tools, sub-agents, handoffs, memory, retrieval (RAG), guardrails, human approval, MCP, tracing, OpenTelemetry and evals, plus a dashboard that streams every step live.

At a hackathon, you change two things: **`apps/agent/src/tools/`** (plug in your APIs) and **`apps/agent/src/agents/assistant.ts`** (describe your problem). Everything else is already wired up.

## Quick start

```bash
bun install
cp .env.example .env          # add OPENAI_API_KEY
bun run db:up                 # Postgres + pgvector in Docker (skip if using Neon)
bun run db:migrate            # create the tables
bun run ingest                # load apps/agent/knowledge/* into the vector store
bun run dev                   # dashboard http://localhost:3000 + backend http://localhost:4000
```

**Using Neon instead of Docker:** paste the Neon connection string into `DATABASE_URL`, then run `bun run db:migrate`. Nothing else changes.

| Command | What it does |
|---|---|
| `bun run dev` | Turborepo starts the backend and the dashboard together |
| `bun run db:up` / `db:down` | Start or stop the local Postgres container |
| `bun run db:generate` | After you edit `schema.ts`: write a new SQL migration |
| `bun run db:migrate` | Apply migrations to the database in `DATABASE_URL` |
| `bun run db:studio` | Browse the database in your browser (Drizzle Studio) |
| `bun run ingest` | Embed the knowledge files for RAG |
| `bun run eval` | Run the agent tests; exits with code 1 if they fail (use in CI) |
| `docker compose --profile observability up -d` | Jaeger trace viewer at http://localhost:16686 |

## Folder structure

```
adk/
├── apps/
│   ├── agent/                      BACKEND: Bun + Express + OpenAI Agents SDK
│   │   ├── src/
│   │   │   ├── index.ts            starts everything: tracing → MCP → HTTP server
│   │   │   ├── config.ts           reads .env and checks it with zod (fails fast)
│   │   │   ├── llm.ts              which model, provider setup, token prices
│   │   │   │
│   │   │   ├── agents/             WHO thinks
│   │   │   │   ├── assistant.ts    the main agent (instructions + tools + guardrails)
│   │   │   │   ├── researcher.ts   sub-agent used as a tool (asks, gets answer back)
│   │   │   │   ├── writer.ts       handoff target (takes over the conversation)
│   │   │   │   ├── style.ts        shared writing rules for every agent
│   │   │   │   └── index.ts        wires the team: sub-agents, handoffs, MCP
│   │   │   │
│   │   │   ├── tools/              WHAT agents can do (one file per tool)
│   │   │   │   ├── helpers.ts      defineTool(): one shape for every tool, never crashes
│   │   │   │   ├── calculator.ts   simplest example
│   │   │   │   ├── time.ts         current date/time
│   │   │   │   ├── web.ts          fetch_url, protected by a tool guardrail
│   │   │   │   ├── knowledge.ts    search_knowledge (RAG)
│   │   │   │   ├── memory.ts       remember / recall (long-term memory)
│   │   │   │   ├── email.ts        send_email: needs human approval
│   │   │   │   └── index.ts        registry: which agent gets which tools
│   │   │   │
│   │   │   ├── guardrails/         SAFETY checks
│   │   │   │   ├── input.ts        before the agent: regex + small-model judge
│   │   │   │   ├── output.ts       before the user sees the answer: secret leaks
│   │   │   │   └── tool.ts         per tool: block private URLs, hide secrets in results
│   │   │   │
│   │   │   ├── memory/
│   │   │   │   ├── session.ts      short-term: chat history in Postgres (SDK Session)
│   │   │   │   └── long-term.ts    facts kept across chats
│   │   │   │
│   │   │   ├── retrieval/          RAG
│   │   │   │   ├── chunk.ts        split documents into overlapping pieces
│   │   │   │   ├── embed.ts        text → vector (OpenAI embeddings)
│   │   │   │   ├── store.ts        save/search vectors in Postgres (pgvector)
│   │   │   │   └── ingest.ts       `bun run ingest` script
│   │   │   │
│   │   │   ├── mcp/servers.ts      connect MCP tool servers from MCP_SERVERS in .env
│   │   │   │
│   │   │   ├── observability/
│   │   │   │   ├── tracing.ts      trace processor: every span → Postgres + live stream
│   │   │   │   └── otel.ts         optional OpenTelemetry export (Jaeger, Langfuse…)
│   │   │   │
│   │   │   ├── evals/
│   │   │   │   ├── cases.ts        test cases (add one for every bug you fix)
│   │   │   │   ├── judge.ts        LLM-as-judge with structured output
│   │   │   │   └── run.ts          `bun run eval` runner
│   │   │   │
│   │   │   ├── runs/               the ENGINE that runs a chat
│   │   │   │   ├── execute.ts      run agent → stream → pause for approval → resume
│   │   │   │   ├── events.ts       SDK stream events → simple RunEvents
│   │   │   │   ├── store.ts        save events (batched) + push to live listeners
│   │   │   │   ├── approvals.ts    parked approvals waiting for a click
│   │   │   │   └── context.ts      per-run object every tool receives
│   │   │   │
│   │   │   ├── routes/
│   │   │   │   ├── runs.ts         chat API + SSE stream + approvals
│   │   │   │   ├── insights.ts     traces, evals, knowledge, agent setup
│   │   │   │   └── sse.ts          Server-Sent Events helper
│   │   │   │
│   │   │   └── db/
│   │   │       ├── schema.ts       all tables in TypeScript (Drizzle)
│   │   │       ├── client.ts       one connection pool (Docker or Neon)
│   │   │       └── migrate.ts      enables pgvector, applies migrations
│   │   ├── drizzle/                generated SQL migrations (commit these)
│   │   └── knowledge/              your documents for RAG (.md / .txt)
│   │
│   └── web/                        DASHBOARD: Next.js 16 + Tailwind 4 + shadcn
│       ├── app/
│       │   ├── page.tsx            new chat
│       │   ├── runs/[id]/          one chat, live
│       │   ├── traces/             all traces + waterfall per trace
│       │   ├── evals/              eval history
│       │   └── agent/              live map of agents, tools, guardrails, MCP, docs
│       ├── components/
│       │   ├── chat/               thread, agent turns, tool rows, approval card,
│       │   │                       guardrail/retrieval cards, inspector (live/trace/logs)
│       │   ├── trace-view.tsx      span waterfall
│       │   └── sidebar.tsx, frame.tsx, ui/…   layout and design system
│       └── lib/
│           ├── api.ts              every call to the backend
│           ├── use-run-stream.ts   opens the SSE stream, keeps events
│           └── run-view.ts         events → what the screen shows (pure function)
│
├── packages/shared/src/index.ts    RunEvent types: the contract between backend and dashboard
├── docker-compose.yml              Postgres+pgvector (+ optional Jaeger)
├── turbo.json                      Turborepo task setup
└── .env.example                    every setting, documented
```

## How one message flows

```
You type in the dashboard
  → POST /runs                                   (routes/runs.ts)
  → executeTurn()                                (runs/execute.ts)
      → input guardrail checks the message       (guardrails/input.ts)
      → session loads the chat history           (memory/session.ts)
      → runner.run(assistant, { stream: true })
          the model decides: answer, call a tool, ask a sub-agent, or hand off
          ├─ tool call      → tools/*.ts runs → result goes back to the model
          ├─ sub-agent      → researcher runs its own loop → answer comes back
          ├─ handoff        → writer takes over the conversation
          └─ needsApproval  → run PAUSES → dashboard shows Approve/Reject
                              → you click → state.approve() → run RESUMES
      → output guardrail checks the final answer (guardrails/output.ts)
  every step → EventForwarder (runs/events.ts) → RunEvent
            → saved in Postgres + sent over SSE  (runs/store.ts)
  every span → trace processor → Postgres + live Trace tab (+ OTel)
Dashboard: EventSource → events[] → buildRunView() → React
```

The stream replays saved events first and then continues live, so a page refresh or reconnect never loses anything.

## The ideas, briefly

- **Agent loop.** The model reads the conversation, then either answers or calls a tool. Your code runs the tool and gives the result back, and this repeats until it answers. The SDK runs this loop for you; `MAX_TURNS` stops a loop that never ends.
- **Tools.** A name, a description and a zod schema. The model chooses tools by reading the **description**, so write it carefully. Use `.nullable()` instead of `.optional()` for optional fields: OpenAI's strict mode needs every field to be present.
- **Context vs. input.** The *input* (the messages) is what the model sees. The *context* (`runs/context.ts`) is your own object that tools receive and the model never sees. Put user ids, API clients and `emit` there.
- **Agents as tools vs. handoffs.** As a tool, a sub-agent works for the main agent and returns its answer, and the main agent stays in charge. In a handoff, the specialist takes over and talks to the user directly.
- **Memory.** Short-term memory is the chat history, sent again on every message (Session). Long-term memory is facts saved across chats (tools).
- **RAG.** Split documents into chunks, embed each one, find the closest chunks by meaning (cosine similarity in pgvector), and give them to the model.
- **Guardrails.** *Input* checks the message before work starts, so a cheap model can protect the expensive one. *Output* checks the answer before the user sees it. *Tool* guardrails check a single tool call and can reject it without stopping the run.
- **Human in the loop.** `needsApproval: true` makes the SDK stop with `interruptions`. You call `approve()` or `reject()` on the saved state and run it again from exactly that point.
- **Tracing / observability.** Each message is a *trace*: a tree of *spans* (model calls, tools, guardrails, handoffs) with timing, tokens and errors. OpenTelemetry is the standard format for sending them to other tools.
- **Evals.** Tests for the agent: hard checks (right tool? key fact? blocked?) plus an LLM judge that scores the answer against a rubric. Run them after every prompt change.
- **SSE.** A single HTTP response that stays open, with the server writing an event each time something happens. It's simpler than WebSockets when data only flows from server to browser.

## Recipes

**Add a tool.** Copy `tools/calculator.ts`, then add it to an agent's list in `tools/index.ts`. Optionally add a friendly status line in `apps/web/components/chat/working-bar.tsx`.

**Make a tool ask first.** Add `needsApproval: true`, or a function such as `(input) => !input.to.endsWith("@mycompany.com")`.

**Add a sub-agent.** Copy `agents/researcher.ts`, then add it to `SUB_AGENTS` in `agents/index.ts`. For a handoff, add it to `HANDOFFS` instead. Optionally give it an icon in `apps/web/components/chat/agent-meta.ts`.

**Add a guardrail.** Write one in `guardrails/` and add it to `inputGuardrails`/`outputGuardrails` of an agent, or to a tool's `inputGuardrails`/`outputGuardrails`.

**Connect an MCP server.** In `.env`:
```
MCP_SERVERS=[{"name":"files","command":"npx -y @modelcontextprotocol/server-filesystem ./knowledge"}]
```

**Give the agent your documents.** Put files in `apps/agent/knowledge/`, then run `bun run ingest`.

**Add a database table.** Edit `db/schema.ts`, then run `bun run db:generate` and `bun run db:migrate`.

**Send traces to Langfuse, Jaeger or Grafana.** Set `OTEL_EXPORTER_OTLP_ENDPOINT` (see `.env.example`).

**Use another model.** Change `OPENAI_MODEL`, or swap the provider in `llm.ts`.

**Show a custom event on the dashboard.** Add it to `RunEvent` in `packages/shared`, call `ctx.emit(...)` in a tool, and handle it in `apps/web/lib/run-view.ts`. TypeScript points to every place that needs updating.

## Before real production

The template is honest about what it doesn't do yet:
- **Auth:** the dashboard sends a random user id. Add Clerk, NextAuth or Supabase Auth and check it in `routes/runs.ts`.
- **Approvals across restarts:** pending approvals live in memory, so a restart fails those runs (they are marked failed). For durable pauses, save `result.state.toString()` and restore it with `RunState.fromString()`.
- **Rate limits and quotas** per user, and a **job queue** if many chats run at once.
- **Costs** in `llm.ts` are estimates; keep the price table up to date.
