// Every call from the dashboard to the agent backend.

import type { Health, RunSummary } from "@adk/shared";

// "/agent" is forwarded to the backend by next.config.ts (rewrites).
// Set NEXT_PUBLIC_AGENT_URL only if the backend lives somewhere else, e.g. https://my-agent.example.com.
export const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL || "/agent";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(AGENT_URL + path, { ...init, headers: { "Content-Type": "application/json" } });
  } catch {
    throw new Error("Can't reach the agent backend. Is `bun run dev` running?");
  }
  const data = await response.json().catch(() => ({}));
  if (response.status >= 502) throw new Error("Can't reach the agent backend. Is `bun run dev` running?");
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data as T;
}

export const getHealth = () => request<Health>("/health");

export const startRun = (question: string) =>
  request<{ runId: string }>("/runs", { method: "POST", body: JSON.stringify({ question }) });

export const listRuns = () => request<RunSummary[]>("/runs");

export const sendMessage = (runId: string, text: string) =>
  request(`/runs/${runId}/messages`, { method: "POST", body: JSON.stringify({ text }) });

export const stopRun = (runId: string) => request(`/runs/${runId}/stop`, { method: "POST" });

export const retryRun = (runId: string) => request(`/runs/${runId}/retry`, { method: "POST" });

export const answerApproval = (runId: string, approvalId: string, approved: boolean) =>
  request(`/runs/${runId}/approvals/${approvalId}`, { method: "POST", body: JSON.stringify({ approved }) });
