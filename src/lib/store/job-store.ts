import { randomUUID } from "crypto";
import type { AgentState, JobRecord, ResearchRequest } from "@/lib/contracts/research";

type JobMap = Map<string, JobRecord>;

const globalForJobs = globalThis as unknown as {
  __researchJobs?: JobMap;
};

const jobs: JobMap = globalForJobs.__researchJobs ?? new Map<string, JobRecord>();
if (!globalForJobs.__researchJobs) {
  globalForJobs.__researchJobs = jobs;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createJob(request: ResearchRequest): JobRecord {
  const id = randomUUID();
  const initialState: AgentState = {
    query: request.topic,
    plan: [],
    gathered_info: [],
    iteration_count: 0,
    status: "planning"
  };

  const job: JobRecord = {
    id,
    request,
    state: initialState,
    createdAt: nowIso(),
    updatedAt: nowIso()
  };

  jobs.set(id, job);
  return job;
}

export function getJob(jobId: string): JobRecord | undefined {
  return jobs.get(jobId);
}

export function updateJobState(jobId: string, state: AgentState): JobRecord {
  const existing = jobs.get(jobId);
  if (!existing) {
    throw new Error(`Job ${jobId} was not found`);
  }

  const updated: JobRecord = {
    ...existing,
    state,
    updatedAt: nowIso()
  };
  jobs.set(jobId, updated);
  return updated;
}

export function markJobFailed(jobId: string, state: AgentState, error: string): JobRecord {
  const existing = jobs.get(jobId);
  if (!existing) {
    throw new Error(`Job ${jobId} was not found`);
  }

  const failed: JobRecord = {
    ...existing,
    state,
    error,
    updatedAt: nowIso()
  };
  jobs.set(jobId, failed);
  return failed;
}

export function listJobs(): JobRecord[] {
  return [...jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
