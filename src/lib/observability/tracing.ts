import type { LangfuseTraceClient } from "langfuse-core";
import type { ResearchRequest } from "@/lib/contracts/research";
import { getLangfuseClient } from "@/lib/langfuse/client";

type TraceNode = "planner" | "executor" | "critic" | "writer" | "notifier";

export type TraceEvent = {
  jobId: string;
  node: TraceNode;
  message: string;
  metadata?: Record<string, unknown>;
};

const globalForTracing = globalThis as unknown as {
  __jobTraces?: Map<string, LangfuseTraceClient>;
};

const traces = globalForTracing.__jobTraces ?? new Map<string, LangfuseTraceClient>();
if (!globalForTracing.__jobTraces) {
  globalForTracing.__jobTraces = traces;
}

export async function initializeTrace(jobId: string, request: ResearchRequest): Promise<void> {
  const langfuse = await getLangfuseClient();
  if (!langfuse) {
    return;
  }

  const trace = langfuse.trace({
    id: jobId,
    name: "research-workflow",
    input: {
      topic: request.topic,
      depth: request.depth
    },
    metadata: {
      emailConfigured: Boolean(request.email),
      webhookConfigured: Boolean(request.webhookUrl)
    }
  });

  traces.set(jobId, trace);
}

export async function traceEvent(event: TraceEvent): Promise<void> {
  console.info("trace", event);

  const trace = traces.get(event.jobId);
  if (!trace) {
    return;
  }

  const span = trace.span({
    name: `${event.node}.${event.message}`,
    input: event.metadata
  });
  span.end({
    output: event.metadata
  });
}

export async function scoreTrace(jobId: string, name: string, value: number, comment?: string): Promise<void> {
  const langfuse = await getLangfuseClient();
  if (!langfuse) {
    return;
  }

  langfuse.score({
    traceId: jobId,
    name,
    value,
    comment
  });
}

export async function finalizeTrace(jobId: string, output: Record<string, unknown>): Promise<void> {
  const trace = traces.get(jobId);
  if (trace) {
    trace.update({
      output
    });
    traces.delete(jobId);
  }

  const langfuse = await getLangfuseClient();
  if (langfuse) {
    await langfuse.flushAsync();
  }
}
