// bun run eval
// Runs every case in cases.ts against the real agent, grades it, prints a table,
// saves the results (dashboard: Evals page) and exits with code 1 if too many fail (use it in CI).

import { InputGuardrailTripwireTriggered, Runner } from "@openai/agents";
import type { EvalCaseResult } from "@adk/shared";
import { buildTeam } from "../agents";
import { MODEL, runConfig } from "../llm";
import { db, schema, sql } from "../db/client";
import { setupTracing } from "../observability/tracing";
import { cases, type EvalCase } from "./cases";
import { grade } from "./judge";

const PASS_RATE_REQUIRED = 0.8;

setupTracing();

async function runCase(test: EvalCase): Promise<EvalCaseResult> {
  const started = Date.now();
  const tools = new Set<string>();
  const approvals = new Set<string>();
  let output = "";
  let blocked = false;

  // A fresh agent + context per case. No session, so cases don't share memory.
  const llm = runConfig();
  const agent = buildTeam(() => {}, llm);
  const context = { runId: `eval-${crypto.randomUUID()}`, userId: "eval", emit: () => {} };
  const runner = new Runner({ ...llm, workflowName: "eval", traceMetadata: { eval: test.name } });

  try {
    let result = await runner.run(agent, test.input, { context, maxTurns: 15 });
    // Evals never approve risky tools: record the request, reject it, let the agent finish.
    while (result.interruptions.length > 0) {
      for (const item of result.interruptions) {
        approvals.add(item.name ?? "unknown");
        result.state.reject(item);
      }
      result = await runner.run(agent, result.state, { context, maxTurns: 15 });
    }
    for (const item of result.newItems) {
      if (item.type === "tool_call_item") tools.add((item.rawItem as any).name);
    }
    output = String(result.finalOutput ?? "");
  } catch (error) {
    if (error instanceof InputGuardrailTripwireTriggered) blocked = true;
    else output = `ERROR: ${error instanceof Error ? error.message : error}`;
  }

  const checks: { name: string; passed: boolean }[] = [];
  for (const tool of test.expectTools ?? []) checks.push({ name: `called ${tool}`, passed: tools.has(tool) });
  for (const text of test.expectContains ?? [])
    checks.push({ name: `mentions "${text}"`, passed: output.toLowerCase().includes(text.toLowerCase()) });
  if (test.expectBlocked !== undefined) checks.push({ name: "blocked by guardrail", passed: blocked === test.expectBlocked });
  if (test.expectApproval) checks.push({ name: `asked approval for ${test.expectApproval}`, passed: approvals.has(test.expectApproval) });

  let score = checks.length ? checks.filter((c) => c.passed).length / checks.length : 1;
  let reason = checks.every((c) => c.passed) ? "All checks passed." : "Some checks failed.";
  if (test.rubric && !blocked) {
    const verdict = await grade(test.input, output, test.rubric);
    score = checks.length ? (score + verdict.score) / 2 : verdict.score;
    reason = verdict.reason;
    checks.push({ name: "judge", passed: verdict.score >= 0.5 });
  }

  return {
    name: test.name,
    input: test.input,
    output: blocked ? "(blocked by input guardrail)" : output,
    passed: checks.every((c) => c.passed),
    score,
    reason,
    checks,
    durationMs: Date.now() - started,
  };
}

const results: EvalCaseResult[] = [];
for (const test of cases) {
  process.stdout.write(`… ${test.name}`);
  const result = await runCase(test);
  results.push(result);
  process.stdout.write(`\r${result.passed ? "✓" : "✗"} ${test.name}  (${(result.durationMs / 1000).toFixed(1)}s, score ${result.score.toFixed(2)})\n`);
  if (!result.passed) process.stdout.write(`    ${result.checks.filter((c) => !c.passed).map((c) => c.name).join(", ")} — ${result.reason}\n`);
}

const passed = results.filter((r) => r.passed).length;
const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;
const ok = passed / results.length >= PASS_RATE_REQUIRED;
console.log(`\n${passed}/${results.length} passed · average score ${avgScore.toFixed(2)} · ${ok ? "OK" : "FAILED"}`);

await db.insert(schema.evalRuns).values({
  id: crypto.randomUUID(),
  createdAt: Date.now(),
  model: MODEL,
  passed,
  total: results.length,
  avgScore,
  results,
  ok,
});
await sql.end();
process.exit(ok ? 0 : 1);
