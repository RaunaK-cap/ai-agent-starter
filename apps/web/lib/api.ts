// Every call from the dashboard to the agent backend.

import type { RunSummary } from "@adk/shared";

// Locally the backend runs on port 4000 of the same machine.
// Using the page's own hostname (not "localhost") means it also works from a phone on the same Wi-Fi.
export const AGENT_URL =
  process.env.NEXT_PUBLIC_AGENT_URL ||
  (typeof window === "undefined" ? "http://localhost:4000" : `http://${window.location.hostname}:4000`);

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(AGENT_URL + path, { ...init, headers: { "Content-Type": "application/json" } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data as T;
}

export const startRun = (question: string) =>
  request<{ runId: string }>("/runs", { method: "POST", body: JSON.stringify({ question }) });

export const listRuns = () => request<RunSummary[]>("/runs");

export const sendMessage = (runId: string, text: string) =>
  request(`/runs/${runId}/messages`, { method: "POST", body: JSON.stringify({ text }) });

export const answerApproval = (runId: string, approvalId: string, approved: boolean) =>
  request(`/runs/${runId}/approvals/${approvalId}`, { method: "POST", body: JSON.stringify({ approved }) });
