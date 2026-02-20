import { randomUUID } from "crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { dirname } from "path";
import type { AgentState, JobRecord, ResearchRequest } from "@/lib/contracts/research";

type JobMap = Map<string, JobRecord>;

const STORE_PATH = process.env.RESEARCH_JOB_STORE_PATH ?? "/tmp/autonomous-research-agent-jobs.json";

function nowIso(): string {
  return new Date().toISOString();
}

function createInitialState(request: ResearchRequest): AgentState {
  return {
    query: request.topic,
    plan: [],
    gathered_info: [],
    iteration_count: 0,
    status: "planning"
  };
}

function buildJobRecord(id: string, request: ResearchRequest): JobRecord {
  return {
    id,
    request,
    state: createInitialState(request),
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}

function readStoreFile(): JobMap {
  try {
    const raw = readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as JobRecord[];
    return new Map(parsed.map((job) => [job.id, job]));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("ENOENT")) {
      return new Map<string, JobRecord>();
    }
    console.warn(`Failed to read job store from ${STORE_PATH}, using empty store: ${message}`);
    return new Map<string, JobRecord>();
  }
}

function writeStoreFile(jobs: JobMap): void {
  mkdirSync(dirname(STORE_PATH), { recursive: true });
  const next = JSON.stringify([...jobs.values()], null, 2);
  const tmpPath = `${STORE_PATH}.tmp`;
  writeFileSync(tmpPath, next, "utf8");
  renameSync(tmpPath, STORE_PATH);
}

function mutateStore(mutator: (jobs: JobMap) => void): void {
  const jobs = readStoreFile();
  mutator(jobs);
  writeStoreFile(jobs);
}

export function createJob(request: ResearchRequest): JobRecord {
  const id = randomUUID();
  const job = buildJobRecord(id, request);

  mutateStore((jobs) => {
    jobs.set(id, job);
  });

  return job;
}

export function ensureJob(jobId: string, request: ResearchRequest): JobRecord {
  let ensured: JobRecord | undefined;

  mutateStore((jobs) => {
    const existing = jobs.get(jobId);
    if (existing) {
      ensured = existing;
      return;
    }

    ensured = buildJobRecord(jobId, request);
    jobs.set(jobId, ensured);
  });

  if (!ensured) {
    throw new Error(`Failed to ensure job ${jobId}`);
  }

  return ensured;
}

export function getJob(jobId: string): JobRecord | undefined {
  return readStoreFile().get(jobId);
}

export function updateJobState(jobId: string, state: AgentState): JobRecord {
  let updated: JobRecord | undefined;

  mutateStore((jobs) => {
    const existing = jobs.get(jobId);
    if (!existing) {
      throw new Error(`Job ${jobId} was not found`);
    }

    updated = {
      ...existing,
      state,
      updatedAt: nowIso()
    };
    jobs.set(jobId, updated);
  });

  if (!updated) {
    throw new Error(`Job ${jobId} was not found`);
  }

  return updated;
}

export function markJobFailed(jobId: string, state: AgentState, error: string): JobRecord {
  let failed: JobRecord | undefined;

  mutateStore((jobs) => {
    const existing = jobs.get(jobId);
    if (!existing) {
      throw new Error(`Job ${jobId} was not found`);
    }

    failed = {
      ...existing,
      state,
      error,
      updatedAt: nowIso()
    };
    jobs.set(jobId, failed);
  });

  if (!failed) {
    throw new Error(`Job ${jobId} was not found`);
  }

  return failed;
}

export function listJobs(): JobRecord[] {
  return [...readStoreFile().values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
