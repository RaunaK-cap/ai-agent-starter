# About this agent template

This project is a starter kit for building AI agents with the OpenAI Agents SDK.
It has a Bun + Express backend (apps/agent) and a Next.js dashboard (apps/web) in one Turborepo.

## What the agent can do

- Answer questions and do exact maths with the calculator tool.
- Search this knowledge base (retrieval, also called RAG).
- Read public web pages with the fetch_url tool.
- Remember facts about the user across chats (remember and recall tools).
- Send emails, but only after a human clicks Approve on the dashboard.
- Ask the researcher sub-agent to dig into a topic.
- Hand the conversation over to the writer agent for long, polished documents.

## Safety

Every message passes an input guardrail (safety_check) before the agent starts.
Every final answer passes an output guardrail (no_secret_leaks).
The fetch_url tool cannot reach localhost or private networks (block_private_urls).

## Observability

Every model call, tool call, guardrail and handoff is recorded as a span in Postgres.
The dashboard shows them on the Traces page with timing, tokens and cost.
Set OTEL_EXPORTER_OTLP_ENDPOINT to also send them to Jaeger, Langfuse or any OpenTelemetry backend.

## Support policy (sample data for testing retrieval)

Refunds are possible within 14 days of purchase. After 14 days we offer account credit instead.
Support answers within one working day. Urgent issues: write "URGENT" in the subject line.
The team works Monday to Friday, 9:00 to 18:00 India time (Asia/Kolkata).
