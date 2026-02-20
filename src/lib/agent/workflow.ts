import { getDepthProfile } from "@/lib/agent/config";
import { runOrchestratedIteration } from "@/lib/agent/mastra-orchestration";
import { initializeState } from "@/lib/agent/nodes";
import type { AgentState, ResearchRequest } from "@/lib/contracts/research";
import { runDeterministicReportChecks } from "@/lib/evals/report-eval";
import { finalizeTrace, initializeTrace, scoreTrace, traceEvent } from "@/lib/observability/tracing";
import { appendJobLog } from "@/lib/store/job-store";
import type { AgentRuntime } from "@/lib/tools/types";

export type WorkflowResult = {
  state: AgentState;
  attempts: number;
};

export async function runResearchWorkflow(runtime: AgentRuntime): Promise<WorkflowResult> {
  const { request, jobId, persistence } = runtime;
  const profile = getDepthProfile(request.depth);
  let state = initializeState(request);
  let lastStatus: AgentState["status"] = state.status;

  const log = async (
    entry: {
      scope: "system" | "workflow" | "llm" | "tool" | "provider";
      level: "debug" | "info" | "warn" | "error";
      message: string;
      metadata?: Record<string, unknown>;
    }
  ) => {
    try {
      appendJobLog(jobId, entry);
    } catch (error) {
      console.warn("Failed appending job log", error);
    }
  };

  try {
    await log({
      scope: "system",
      level: "info",
      message: "Research workflow started",
      metadata: {
        topic: request.topic,
        depth: request.depth
      }
    });
    await initializeTrace(jobId, request);
    await persistence.persist(jobId, state);

    for (let attempt = 0; attempt <= profile.maxIterations; attempt += 1) {
      await traceEvent({
        jobId,
        node: "planner",
        message: "Generating research plan",
        metadata: { attempt: attempt + 1 }
      });
      state = {
        ...state,
        status: "planning",
        iteration_count: attempt
      };
      await persistence.persist(jobId, state);

      const iteration = await runOrchestratedIteration(runtime, state, attempt, profile.maxIterations, async (progress) => {
        state = {
          ...state,
          ...progress,
          iteration_count: attempt
        };
        if (progress.status !== lastStatus) {
          lastStatus = progress.status;
          await log({
            scope: "workflow",
            level: "info",
            message: `Status changed to ${progress.status}`,
            metadata: {
              attempt: attempt + 1,
              sourceCount: state.gathered_info.length
            }
          });
        }
        await persistence.persist(jobId, state);
      }, async (entry) => {
        await log(entry);
      });

      state = {
        ...state,
        status: "planning",
        iteration_count: attempt,
        plan: iteration.plan
      };
      await persistence.persist(jobId, state);

      await traceEvent({
        jobId,
        node: "executor",
        message: "Running search/scrape tools",
        metadata: {
          planSize: iteration.plan.length,
          orchestration: iteration.provider
        }
      });
      state = {
        ...state,
        status: "researching",
        gathered_info: iteration.gatheredInfo
      };
      await persistence.persist(jobId, state);

      state = { ...state, status: "critiquing", iteration_count: attempt };
      await persistence.persist(jobId, state);
      await traceEvent({
        jobId,
        node: "critic",
        message: "Evaluated research quality",
        metadata: {
          isSufficient: iteration.critique.isSufficient,
          avgRelevance: iteration.critique.averageRelevance,
          missingAngles: iteration.critique.missingAngles
        }
      });

      if (iteration.finalReport) {
        await traceEvent({
          jobId,
          node: "writer",
          message: "Generating final report"
        });
        state = { ...state, status: "writing" };
        await persistence.persist(jobId, state);
        state = {
          ...state,
          status: "completed",
          final_report: iteration.finalReport
        };
        const evalResult = runDeterministicReportChecks(state);
        await traceEvent({
          jobId,
          node: "writer",
          message: "Post-write deterministic checks completed",
          metadata: evalResult
        });
        await scoreTrace(jobId, "deterministic_report_quality", evalResult.score, evalResult.notes.join("; "));

        if (!evalResult.pass) {
          throw new Error(`Report quality checks failed: ${evalResult.notes.join("; ")}`);
        }

        await persistence.complete(jobId, state);

        await traceEvent({
          jobId,
          node: "notifier",
          message: "Delivering report",
          metadata: {
            email: Boolean(request.email),
            webhook: Boolean(request.webhookUrl)
          }
        });
        await runtime.tools.sendReport({
          topic: request.topic,
          report: state.final_report ?? "",
          email: request.email,
          webhookUrl: request.webhookUrl
        });

        await finalizeTrace(jobId, {
          status: "completed",
          attempts: attempt + 1,
          sourceCount: state.gathered_info.length
        });
        await log({
          scope: "system",
          level: "info",
          message: "Research workflow completed",
          metadata: {
            attempts: attempt + 1,
            sourceCount: state.gathered_info.length
          }
        });

        return {
          state,
          attempts: attempt + 1
        };
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown workflow failure";
    await log({
      scope: "system",
      level: "error",
      message: "Research workflow failed",
      metadata: { error: message }
    });
    const failedState: AgentState = {
      ...state,
      status: "failed"
    };
    await persistence.fail(jobId, failedState, message);
    await finalizeTrace(jobId, {
      status: "failed",
      error: message
    });
    throw error;
  }

  const fallbackError = new Error("Workflow exited unexpectedly");
  await log({
    scope: "system",
    level: "error",
    message: "Research workflow exited unexpectedly",
    metadata: { error: fallbackError.message }
  });
  await persistence.fail(jobId, { ...state, status: "failed" }, fallbackError.message);
  await finalizeTrace(jobId, {
    status: "failed",
    error: fallbackError.message
  });
  throw fallbackError;
}

export function createRuntime(jobId: string, request: ResearchRequest, runtime: Omit<AgentRuntime, "jobId" | "request">): AgentRuntime {
  return {
    ...runtime,
    jobId,
    request
  };
}
