import type { AgentState } from "@/lib/contracts/research";
import { markJobFailed, updateJobState } from "@/lib/store/job-store";
import type { PersistenceAdapter } from "@/lib/tools/types";

export function createPersistenceAdapter(): PersistenceAdapter {
  return {
    async persist(jobId: string, state: AgentState): Promise<void> {
      updateJobState(jobId, state);
    },
    async fail(jobId: string, state: AgentState, error: string): Promise<void> {
      markJobFailed(jobId, state, error);
    },
    async complete(jobId: string, state: AgentState): Promise<void> {
      updateJobState(jobId, state);
    }
  };
}
