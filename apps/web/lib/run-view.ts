// Turns the list of events of a chat into what the screen shows.
// Pure function: same events in, same view out. That is what makes replay after a refresh work.
//
// The main output is `items`: the chat thread in the order things happened
// (your messages, agent turns with their tool calls, approvals, guardrails, the final answer).

import type { RunStatus, StoredEvent } from "@adk/shared";

export type ToolCall = {
  callId: string;
  tool: string;
  input: unknown;
  output?: unknown;
  ok?: boolean; // undefined = still running
  at: number;
  doneAt?: number;
};

export type AgentTurn = {
  id: string;
  agent: string;
  text: string;
  tools: ToolCall[];
  finished: boolean;
  continued: boolean; // same agent again after something else appeared in between
  at: number;
  breakNext?: boolean; // a tool ran since the last text: start the next text on a new paragraph
};

export type Approval = { approvalId: string; agent: string; tool: string; input: unknown; approved?: boolean; cancelled?: boolean; at: number };
export type Guardrail = { guardrail: string; stage: string; message: string; at: number };

export type ThreadItem =
  | { kind: "user"; id: string; text: string; at: number }
  | { kind: "agent"; id: string; turn: AgentTurn }
  | { kind: "approval"; id: string; approval: Approval }
  | { kind: "guardrail"; id: string; guardrail: Guardrail }
  | { kind: "summary"; id: string; text: string; at: number }
  | { kind: "error"; id: string; text: string; at: number };

// Who is working right now and on what, for the live "working" bar.
export type Activity = { agent: string; tool?: string; since: number };

export type RunView = {
  question: string;
  status: RunStatus;
  items: ThreadItem[];
  toolCount: number;
  activity?: Activity;
};

export function buildRunView(events: StoredEvent[]): RunView {
  const view: RunView = { question: "", status: "running", items: [], toolCount: 0 };
  const calls = new Map<string, ToolCall>();
  const approvals = new Map<string, Approval>();
  let activity: Activity | undefined;
  let lastAt = 0;

  // The agent turn that new text/tools go into. If something else was added to the thread
  // since the agent last spoke, start a new "continued" turn so the thread stays in order.
  function turnFor(agent: string, at: number): AgentTurn {
    const last = view.items[view.items.length - 1];
    if (last?.kind === "agent" && last.turn.agent === agent && !last.turn.finished) return last.turn;
    const continued = view.items.some((item) => item.kind === "agent" && item.turn.agent === agent && !item.turn.finished);
    const turn: AgentTurn = { id: `${agent}-${at}-${view.items.length}`, agent, text: "", tools: [], finished: false, continued, at };
    view.items.push({ kind: "agent", id: turn.id, turn });
    return turn;
  }

  for (const event of events) {
    const id = `e${event.seq}`;
    lastAt = event.at;

    switch (event.type) {
      case "run.started":
        view.question = event.question;
        view.items.push({ kind: "user", id, text: event.question, at: event.at });
        break;

      case "user.message":
        view.items.push({ kind: "user", id, text: event.text, at: event.at });
        break;

      case "run.status":
        view.status = event.status;
        break;

      case "run.finished":
        view.status = event.status;
        for (const approval of approvals.values()) {
          if (approval.approved === undefined) approval.cancelled = true;
        }
        for (const call of calls.values()) {
          if (call.ok === undefined) {
            call.ok = false;
            call.output = event.status === "stopped" ? "Stopped" : "No result";
            call.doneAt = event.at;
          }
        }
        // The answer is usually already on screen as streamed text: don't repeat it.
        if (event.summary && !alreadyShown(view.items, event.summary)) {
          view.items.push({ kind: "summary", id, text: event.summary, at: event.at });
        }
        if (event.error) view.items.push({ kind: "error", id, text: event.error, at: event.at });
        activity = undefined;
        break;

      case "agent.started":
        activity = { agent: event.agent, since: event.at };
        break;

      case "agent.text": {
        const turn = turnFor(event.agent, event.at);
        if (event.delta.trim() && turn.breakNext && turn.text) turn.text = turn.text.trimEnd() + "\n\n";
        if (event.delta.trim()) turn.breakNext = false;
        turn.text += turn.text ? event.delta : event.delta.trimStart();
        break;
      }

      case "agent.finished":
        for (const item of view.items) if (item.kind === "agent" && item.turn.agent === event.agent) item.turn.finished = true;
        break;

      case "tool.called": {
        const call: ToolCall = { callId: event.callId, tool: event.tool, input: event.input, at: event.at };
        const turn = turnFor(event.agent, event.at);
        turn.tools.push(call);
        turn.breakNext = true;
        calls.set(event.callId, call);
        view.toolCount++;
        activity = { agent: event.agent, tool: event.tool, since: event.at };
        break;
      }

      case "tool.result": {
        const call = calls.get(event.callId);
        if (call) {
          call.output = event.output;
          call.ok = event.ok;
          call.doneAt = event.at;
        }
        activity = { agent: event.agent, since: event.at }; // back to thinking
        break;
      }

      case "approval.needed": {
        const approval: Approval = { approvalId: event.approvalId, agent: event.agent, tool: event.tool, input: event.input, at: event.at };
        approvals.set(event.approvalId, approval);
        view.items.push({ kind: "approval", id, approval });
        break;
      }

      case "approval.resolved": {
        const approval = approvals.get(event.approvalId);
        if (approval) approval.approved = event.approved;
        break;
      }

      case "guardrail.tripped":
        view.items.push({
          kind: "guardrail",
          id,
          guardrail: { guardrail: event.guardrail, stage: event.stage, message: event.message, at: event.at },
        });
        break;
    }
  }

  if (view.status === "running") view.activity = activity ?? { agent: "assistant", since: lastAt || Date.now() };
  return view;
}

function alreadyShown(items: ThreadItem[], text: string) {
  const plain = (value: string) => value.replace(/\s+/g, " ").trim();
  const last = [...items].reverse().find((item) => item.kind === "agent");
  return last?.kind === "agent" && plain(last.turn.text).endsWith(plain(text));
}
