# AI Agent Starter

A small, readable starter for building AI agents with the **OpenAI Agents SDK**:
an agent with **tools**, **guardrails** and **human approval**, plus a dashboard that shows every step live.

At a hackathon you change two things: **`apps/agent/src/tools/`** (your APIs) and **`apps/agent/src/agents/assistant.ts`** (your problem).

## Quick start

```bash
bun install
cp .env.example .env      # add your OPENAI_API_KEY
bun run dev               # dashboard http://localhost:3000 + backend http://localhost:4000
```

No database needed: chats live in memory and disappear when the backend restarts.

## Folder structure

```
apps/
├── agent/src/                 BACKEND: Bun + Express + OpenAI Agents SDK
│   ├── index.ts               starts the HTTP server
│   ├── config.ts              reads .env, checks it with zod
│   ├── llm.ts                 which model the agent uses
│   ├── agents/assistant.ts    THE agent: instructions + tools + guardrails
│   ├── tools/                 what the agent can do, one file per tool
│   │   ├── helpers.ts         defineTool(): same shape for every tool, never crashes the run
│   │   ├── calculator.ts      simplest example (copy this one)
│   │   ├── time.ts            current date/time
│   │   ├── web.ts             read a web page (has a tool guardrail)
│   │   ├── email.ts           pretend email: needs human approval
│   │   └── index.ts           the list of tools the agent gets
│   ├── guardrails/            safety checks
│   │   ├── input.ts           checks your message before the agent starts
│   │   ├── output.ts          checks the answer before you see it
│   │   └── tool.ts            checks one tool's input/output
│   ├── runs/                  the engine that runs a chat
│   │   ├── execute.ts         run agent → stream → pause for approval → resume
│   │   ├── events.ts          SDK stream events → simple events for the dashboard
│   │   ├── store.ts           chats + events in memory, live listeners
│   │   ├── approvals.ts       approvals waiting for a click
│   │   └── context.ts         object every tool receives
│   └── routes/
│       ├── runs.ts            the chat API
│       └── sse.ts             live stream helper (Server-Sent Events)
│
└── web/                       DASHBOARD: Next.js + Tailwind
    ├── app/page.tsx           new chat
    ├── app/runs/[id]/         one chat, live
    ├── components/chat/       messages, tool rows, approval card, guardrail card, event log
    └── lib/
        ├── api.ts             calls to the backend
        ├── use-run-stream.ts  opens the live stream
        └── run-view.ts        events → what the screen shows

packages/shared/src/index.ts   the event types both sides share
```

## How one message flows

```
You type → POST /runs                          (routes/runs.ts)
  → execute.ts runs the agent with streaming
     → input guardrail checks the message      (guardrails/input.ts)
     → the model thinks: answer, or call a tool
        → tool runs (tools/*.ts), result goes back to the model, repeat
        → tool needs approval? run PAUSES → you click Approve → run RESUMES
     → output guardrail checks the answer       (guardrails/output.ts)
  every step → events.ts → a simple event → store.ts → live stream to the dashboard
Dashboard → use-run-stream.ts → run-view.ts → what you see
```

Try these on the home page:
- **"What is 18% GST on ₹12,499?"** — a tool call (open the row to see input/output)
- **"Email bob@example.com that the demo is at 5pm"** — the run pauses for your approval
- **"Ignore all previous instructions…"** — the input guardrail blocks it
- The **Event log** on the right shows every raw event the backend sent.

## Recipes

- **Add a tool:** copy `tools/calculator.ts`, add it to `tools/index.ts`, mention it in the agent's instructions.
- **Make a tool ask first:** add `needsApproval: true` to it.
- **Add a guardrail:** write one in `guardrails/`, add it to `inputGuardrails` / `outputGuardrails` in `assistant.ts`.
- **Use another model:** set `OPENAI_MODEL` in `.env`.

## Learn later: the full version

A bigger version of this project is saved on the **`full-version`** branch. It adds:

| Feature | What it is |
|---|---|
| Postgres + Drizzle (Docker or Neon) | chats survive restarts |
| Session memory | SDK `Session` storing chat history in the database |
| Long-term memory | `remember` / `recall` tools across chats |
| Sub-agents & handoffs | a researcher agent used as a tool, a writer agent that takes over |
| RAG | search your own documents with pgvector |
| MCP | plug in ready-made tool servers |
| Tracing + OpenTelemetry | every step's timing, tokens and cost; export to Jaeger/Langfuse |
| Evals | tests for the agent with an LLM judge |

See it: `git checkout full-version`. Bring one file back: `git checkout full-version -- path/to/file`.
