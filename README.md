# Autonomous Deep Research Agent

This project runs a research workflow with:

- `Mastra` for agent orchestration (`Planner -> Executor -> Critic -> Writer`)
- `Vercel AI SDK + Google Gemini` for planning/report generation
- `Langfuse` for tracing, prompt management, and eval scoring
- `Next.js` for API + UI
- `Trigger.dev` for durable background execution

## Core flow

The main runtime is in:

- `src/lib/agent/workflow.ts`
- `src/lib/agent/mastra-orchestration.ts`

Behavior:

1. Planner generates a structured search plan (Gemini via AI SDK).
2. Executor gathers evidence via tools.
3. Critic evaluates coverage/relevance thresholds.
4. Writer generates final markdown report when quality is sufficient or max iterations are reached.
5. Final deterministic checks run and are scored into Langfuse.
6. UI side drawer shows per-job logs (workflow, LLM, tools/providers) from `/api/research/:jobId/logs`.

## Langfuse usage

- Tracing: `src/lib/observability/tracing.ts`
- Prompt management: `src/lib/agent/prompt-management.ts`
- Client wiring: `src/lib/langfuse/client.ts`
- Deterministic eval score emission: in `src/lib/agent/workflow.ts`

Prompt names used:

- `research-planner`
- `research-writer`

If prompts are missing in Langfuse, local fallback templates are used.

## Local development

1. Install dependencies:
   `npm install`
2. Set env vars:
   `cp .env.example .env`
3. Start dev server:
   `npm run dev`
4. Open:
   `http://localhost:3000`

## Required environment variables

- `GOOGLE_GENERATIVE_AI_API_KEY`
- `LANGFUSE_PUBLIC_KEY`
- `LANGFUSE_SECRET_KEY`

## Optional environment variables

- `GEMINI_MODEL` (default: `gemini-2.5-flash`)
- `GEMINI_MODEL_FALLBACKS` (comma-separated fallback models)
- `LLM_CALL_TIMEOUT_MS` (timeout per LLM call, default `25000`)
- `MASTRA_ITERATION_TIMEOUT_MS` (timeout per orchestration iteration, default `90000`)
- `LANGFUSE_BASE_URL` (default: `https://cloud.langfuse.com`)
- `LANGFUSE_PROMPT_LABEL` (default: `production`)
- `TRIGGER_SECRET_KEY` (for Trigger.dev v3 background execution)
- `TRIGGER_API_KEY` (legacy alias, automatically mapped to `TRIGGER_SECRET_KEY`)
- `RESEARCH_JOB_STORE_PATH` (shared job state file for Next + Trigger, default `/tmp/autonomous-research-agent-jobs.json`)
- Tool/delivery providers:
  - `TAVILY_API_KEY`
  - `EXA_API_KEY`
  - `FIRECRAWL_API_KEY`
  - `RESEND_API_KEY`
  - `RESEND_FROM`
