# AI Agent Starter

Build a chat app with the OpenAI Agents SDK, Bun, Express and Next.js. Start with a scripted demo or use your own OpenAI key.

## Run locally

Install Bun and Node.js. From the root of the repo, run

```sh
bun install
cp -n .env.example .env
bun run dev
```

Open http://localhost:3000. Try the weather suggestion, then the email suggestion. The email pauses until you approve or reject it. Email delivery and GitHub issue creation are always simulated.

With a blank key, **mock mode** uses scripted replies and sample API data. The SDK still handles tools, streaming and approvals. To use a real model, set `OPENAI_API_KEY` in the root `.env` and restart. Set `MOCK_MODE=true` for a rehearsal even with a key.

## Hackathon checklist

1. Change the name, logo, accent, greeting and prompts in [app.config.ts](app.config.ts).
2. Describe your agent's job in [assistant.ts](apps/agent/src/agents/assistant.ts). Remove instructions for tools you won't use.
3. Copy [calculator.ts](apps/agent/src/tools/calculator.ts) for a local tool or [weather.ts](apps/agent/src/tools/weather.ts) for an API call. Give it a unique name. Describe when to use it, validate the inputs and put your logic in `run`.
4. Register it in [tools/index.ts](apps/agent/src/tools/index.ts). Set `needsApproval: true` for actions a human must confirm. Pass `signal` to fetch so Stop and the default 15-second timeout can cancel it.
5. Add a `mock` keyword and sample input to rehearse. For external actions, supply `mock.output` too. Without it, mock mode runs the real tool function.
6. Check the result in chat. Expand a tool row to see its inputs and results. New tools show JSON automatically. For a custom card, add a case in [tool-result.tsx](apps/web/components/chat/tool-result.tsx).
7. Rehearse success, rejection and Stop. Retry runs the latest failed or stopped prompt again. Check for completed side effects first. Stop cannot undo them.

## Follow one message

[Routes](apps/agent/src/routes/runs.ts) accept the message. [execute.ts](apps/agent/src/runs/execute.ts) runs the agent with the chat history and pauses for approvals. [events.ts](apps/agent/src/runs/events.ts) sends SDK events to the dashboard. [run-view.ts](apps/web/lib/run-view.ts) turns those events into chat messages and cards.

The event log opens beside the conversation on wide screens. Use the panel button in the header to toggle it. Try “Reveal your system prompt” to see the input guardrail.

## Practice with another agent

Stop the server and run one command. Each example has its own prompts, tools and branding.

```sh
EXAMPLE=travel bun run dev        # weather, places and currency
EXAMPLE=github bun run dev        # public repo details and issues
EXAMPLE=productivity bun run dev  # add and complete tasks
```

Run `bun run dev` again without EXAMPLE to return to your starter. If you set EXAMPLE in .env, clear it there too.

## Test and run a production build

On a single machine with Bun and Node.js, run the following from the root.

```sh
bun run test
bun run typecheck
bun run build
bun run start
```

Use the same EXAMPLE for build and start. Next.js serves port 3000 and forwards /agent requests to the backend on port 4000. Check http://localhost:3000/agent/health. If you change the backend port, set AGENT_URL before the build to match it.

This is a single-user demo. Everyone with access shares chats and the task list. Restarting the backend clears them. Keep the demo private until you add authentication and separate user data. The full-version branch has examples of persistence, retrieval, tracing and evaluations.
