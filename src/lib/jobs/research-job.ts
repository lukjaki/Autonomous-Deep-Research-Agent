import { createRuntime, runResearchWorkflow } from "@/lib/agent/workflow";
import { ResearchTaskPayloadSchema, type ResearchRequest } from "@/lib/contracts/research";
import { ensureJob } from "@/lib/store/job-store";
import { createPersistenceAdapter } from "@/lib/store/persistence";
import { createToolset } from "@/lib/tools";

export async function runResearchJob(jobId: string, request: ResearchRequest): Promise<void> {
  ensureJob(jobId, request);
  const runtime = createRuntime(jobId, request, {
    tools: createToolset(),
    persistence: createPersistenceAdapter()
  });
  await runResearchWorkflow(runtime);
}

export async function enqueueResearchJob(jobId: string, request: ResearchRequest): Promise<"trigger" | "local"> {
  const payload = ResearchTaskPayloadSchema.parse({ jobId, request });

  if (!process.env.TRIGGER_SECRET_KEY && process.env.TRIGGER_API_KEY) {
    // Trigger.dev v3 expects TRIGGER_SECRET_KEY; support older env naming as alias.
    process.env.TRIGGER_SECRET_KEY = process.env.TRIGGER_API_KEY;
  }

  if (process.env.TRIGGER_SECRET_KEY) {
    try {
      const { tasks } = await import("@trigger.dev/sdk/v3");
      await tasks.trigger("research-agent-task", payload);
      return "trigger";
    } catch (error) {
      console.error("Failed to enqueue Trigger.dev task, falling back to local execution", error);
    }
  }

  void runResearchJob(jobId, request).catch((error) => {
    console.error("Local research execution failed", error);
  });

  return "local";
}
