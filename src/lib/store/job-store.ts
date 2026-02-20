import { randomUUID } from "crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { dirname } from "path";
import type { AgentState, JobLogEntry, JobLogLevel, JobLogScope, JobRecord, ResearchRequest } from "@/lib/contracts/research";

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
    updatedAt: nowIso(),
    logs: []
  };
}

function normalizeJobRecord(job: JobRecord | (Omit<JobRecord, "logs"> & { logs?: JobLogEntry[] })): JobRecord {
  return {
    ...job,
    logs: job.logs ?? []
  };
}

function readStoreFile(): JobMap {
  try {
    const raw = readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Array<JobRecord | (Omit<JobRecord, "logs"> & { logs?: JobLogEntry[] })>;
    return new Map(parsed.map((job) => [job.id, normalizeJobRecord(job)]));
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
  const job = readStoreFile().get(jobId);
  return job ? normalizeJobRecord(job) : undefined;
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
  return [...readStoreFile().values()]
    .map((job) => normalizeJobRecord(job))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listJobLogs(jobId: string): JobLogEntry[] {
  const job = getJob(jobId);
  if (!job) return [];
  return job.logs.slice().sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export function appendJobLog(
  jobId: string,
  input: {
    scope: JobLogScope;
    level: JobLogLevel;
    message: string;
    metadata?: Record<string, unknown>;
  }
): JobLogEntry {
  let created: JobLogEntry | undefined;

  mutateStore((jobs) => {
    const existing = jobs.get(jobId);
    if (!existing) {
      throw new Error(`Job ${jobId} was not found`);
    }

    created = {
      id: randomUUID(),
      timestamp: nowIso(),
      scope: input.scope,
      level: input.level,
      message: input.message,
      metadata: input.metadata
    };

    const normalized = normalizeJobRecord(existing);
    const nextLogs = [...normalized.logs, created].slice(-500);
    jobs.set(jobId, {
      ...normalized,
      logs: nextLogs,
      updatedAt: nowIso()
    });
  });

  if (!created) {
    throw new Error(`Failed appending log for job ${jobId}`);
  }

  return created;
}
