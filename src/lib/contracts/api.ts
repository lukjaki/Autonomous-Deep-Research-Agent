import type { JobLogEntry, JobRecord } from "@/lib/contracts/research";

export type CreateResearchJobResponse = {
  jobId: string;
  mode: "trigger" | "local";
};

export type ResearchJobStatusResponse = {
  job: JobRecord;
};

export type ResearchJobLogsResponse = {
  jobId: string;
  logs: JobLogEntry[];
};
