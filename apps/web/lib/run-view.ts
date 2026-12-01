// Turns the list of events of a run into what the screen shows.
// Pure function: same events in, same view out. That is what makes replay after a refresh work.
//
// The main output is `items`: the chat thread in the order things happened
// (your messages, agent turns with their tool calls, approvals, guardrails, handoffs, the final answer).

import {
  EMPTY_USAGE,
  type AgentName,
  type RetrievalHit,
  type RunStatus,
  type SpanRecord,
  type StoredEvent,
  type Usage,
} from "@adk/shared";

export type ToolCall = {
  callId: string;
  tool: string;
  input: unknown;
  output?: unknown;
  ok?: boolean;
  at: number;
  doneAt?: number;
};

export type AgentTurn = {
  id: string;
  agent: AgentName;
  parent?: AgentName;
  task?: string;
  text: string;
  tools: ToolCall[];
  finished: boolean;
  continued: boolean; // same agent again after something else appeared in between
  at: number;
  breakNext?: boolean; // a tool ran since the last text: start the next text on a new paragraph
};

export type Approval = {
  approvalId: string;
  agent: AgentName;
  tool: string;
  input: unknown;
  approved?: boolean;
  at: number;
};

export type Retrieval = { query: string; hits: RetrievalHit[]; at: number };
export type Guardrail = { guardrail: string; stage: string; message: string; at: number };

export type ThreadItem =
  | { kind: "user"; id: string; text: string; at: number }
  | { kind: "agent"; id: string; turn: AgentTurn }
  | { kind: "approval"; id: string; approval: Approval }
  | { kind: "handoff"; id: string; from: string; to: string; at: number }
  | { kind: "guardrail"; id: string; guardrail: Guardrail }
  | { kind: "retrieval"; id: string; retrieval: Retrieval }
  | { kind: "summary"; id: string; text: string; at: number }
  | { kind: "error"; id: string; text: string; at: number };

// Who is working right now and on what, for the live "working" bar.
export type Activity = { agent: AgentName; tool?: string; since: number };

export type RunView = {
  question: string;
  status: RunStatus;
  items: ThreadItem[];
  usage: Usage;
  spans: SpanRecord[];
  retrievals: Retrieval[];
  guardrails: Guardrail[];
  approvals: Approval[];
  agentsSeen: AgentName[];
  toolCount: number;
  startedAt?: number;
  lastAt?: number;
  activity?: Activity;
};

export function buildRunView(events: StoredEvent[]): RunView {
  const view: RunView = {
    question: "",
    status: "running",
    items: [],
    usage: EMPTY_USAGE,
    spans: [],
    retrievals: [],
    guardrails: [],
    approvals: [],
    agentsSeen: [],
    toolCount: 0,
  };

  const calls = new Map<string, ToolCall>();
  const seenAgent = new Set<AgentName>();
  const parents = new Map<AgentName, AgentName | undefined>();
  const tasks = new Map<AgentName, string | undefined>();
  let active: Activity[] = []; // agents working now, newest last (a sub-agent runs inside the main agent)
  const openTools = new Map<string, Activity>(); // callId -> tool still running

  // The agent turn that new text/tools go into. If something else was added to the thread
  // since that agent last spoke, start a new "continued" turn so the thread stays in order.
  function turnFor(agent: AgentName, at: number): AgentTurn {
    const last = view.items[view.items.length - 1];
    if (last?.kind === "agent" && last.turn.agent === agent && !last.turn.finished) return last.turn;

    const turn: AgentTurn = {
      id: `${agent}-${at}-${view.items.length}`,
      agent,
      parent: parents.get(agent),
      task: seenAgent.has(agent) ? undefined : tasks.get(agent),
      text: "",
      tools: [],
      finished: false,
      continued: seenAgent.has(agent),
      at,
    };
    seenAgent.add(agent);
    if (!view.agentsSeen.includes(agent)) view.agentsSeen.push(agent);
    view.items.push({ kind: "agent", id: turn.id, turn });
    return turn;
  }

  function finishTurns(agent: AgentName) {
    for (const item of view.items) {
      if (item.kind === "agent" && item.turn.agent === agent) item.turn.finished = true;
    }
  }

  for (const event of events) {
    view.lastAt = event.at;
    const id = `e${event.seq}`;

    switch (event.type) {
      case "run.started":
        view.question = event.question;
        view.startedAt = event.at;
        view.items.push({ kind: "user", id, text: event.question, at: event.at });
        break;

      case "user.message":
        view.items.push({ kind: "user", id, text: event.text, at: event.at });
        active = [];
        seenAgent.clear(); // a new turn of the conversation starts fresh
        break;

      case "run.status":
        view.status = event.status;
        break;

      case "run.finished":
        view.status = event.status;
        // The answer is usually already on screen as streamed text: don't repeat it.
        if (event.summary && !alreadyShown(view.items, event.summary)) {
          view.items.push({ kind: "summary", id, text: event.summary, at: event.at });
        }
        if (event.error) view.items.push({ kind: "error", id, text: event.error, at: event.at });
        for (const item of view.items) if (item.kind === "agent") item.turn.finished = true;
        active = [];
        break;

      case "agent.started":
        parents.set(event.agent, event.parent);
        tasks.set(event.agent, event.task);
        seenAgent.delete(event.agent);
        active = active.filter((a) => a.agent !== event.agent);
        active.push({ agent: event.agent, since: event.at });
        break;

      case "agent.text": {
        const turn = turnFor(event.agent, event.at);
        if (event.delta.trim()) {
          if (turn.breakNext && turn.text) turn.text = turn.text.trimEnd() + "\n\n";
          turn.breakNext = false;
        }
        turn.text += turn.text ? event.delta : event.delta.trimStart();
        break;
      }

      case "agent.finished":
        finishTurns(event.agent);
        active = active.filter((a) => a.agent !== event.agent);
        if (active.length) active[active.length - 1].since = event.at; // the parent is thinking again
        break;

      case "agent.handoff":
        view.items.push({ kind: "handoff", id, from: event.from, to: event.to, at: event.at });
        break;

      case "tool.called": {
        const call: ToolCall = { callId: event.callId, tool: event.tool, input: event.input, at: event.at };
        const turn = turnFor(event.agent, event.at);
        turn.tools.push(call);
        turn.breakNext = true;
        calls.set(event.callId, call);
        view.toolCount++;
        openTools.set(event.callId, { agent: event.agent, tool: event.tool, since: event.at });
        break;
      }

      case "tool.result": {
        const call = calls.get(event.callId);
        openTools.delete(event.callId);
        for (const a of active) if (a.agent === event.agent) a.since = event.at;
        if (call) {
          call.output = event.output;
          call.ok = event.ok;
          call.doneAt = event.at;
        } else {
          // The SDK only reports some tool calls after they ran (e.g. right after an approval).
          const turn = turnFor(event.agent, event.at);
          turn.tools.push({ callId: event.callId, tool: event.tool, input: undefined, output: event.output, ok: event.ok, at: event.at, doneAt: event.at });
          view.toolCount++;
        }
        break;
      }

      case "approval.needed": {
        const approval: Approval = { approvalId: event.approvalId, agent: event.agent, tool: event.tool, input: event.input, at: event.at };
        view.approvals.push(approval);
        view.items.push({ kind: "approval", id, approval });
        break;
      }

      case "approval.resolved":
        for (const approval of view.approvals) {
          if (approval.approvalId === event.approvalId) approval.approved = event.approved;
        }
        break;

      case "guardrail.tripped": {
        const guardrail: Guardrail = { guardrail: event.guardrail, stage: event.stage, message: event.message, at: event.at };
        view.guardrails.push(guardrail);
        view.items.push({ kind: "guardrail", id, guardrail });
        break;
      }

      case "retrieval.results": {
        const retrieval: Retrieval = { query: event.query, hits: event.hits, at: event.at };
        view.retrievals.push(retrieval);
        view.items.push({ kind: "retrieval", id, retrieval });
        break;
      }

      case "usage.updated":
        view.usage = event.usage;
        break;

      case "span.ended":
        view.spans.push(event.span);
        break;
    }
  }

  if (view.status === "running") {
    const current = active[active.length - 1] ?? { agent: view.agentsSeen[0] ?? "assistant", since: view.lastAt ?? Date.now() };
    const tool = [...openTools.values()].filter((t) => t.agent === current.agent).pop();
    view.activity = tool ?? current;
  }
  return view;
}

function alreadyShown(items: ThreadItem[], text: string) {
  const plain = (value: string) => value.replace(/\s+/g, " ").trim();
  const last = [...items].reverse().find((item) => item.kind === "agent");
  return last?.kind === "agent" && plain(last.turn.text).endsWith(plain(text));
}
