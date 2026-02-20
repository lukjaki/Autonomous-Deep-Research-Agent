import { task } from "@trigger.dev/sdk/v3";
import { ResearchTaskPayloadSchema } from "@/lib/contracts/research";
import { runResearchJob } from "@/lib/jobs/research-job";

export const researchAgentTask = task({
  id: "research-agent-task",
  retry: {
    maxAttempts: 5,
    factor: 2,
    minTimeoutInMs: 1_000,
    maxTimeoutInMs: 20_000
  },
  run: async (payload) => {
    const { jobId, request } = ResearchTaskPayloadSchema.parse(payload);
    await runResearchJob(jobId, request);
    return {
      jobId,
      status: "completed"
    };
  }
});
