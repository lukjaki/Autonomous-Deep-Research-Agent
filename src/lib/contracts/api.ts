import type { JobRecord } from "@/lib/contracts/research";

export type CreateResearchJobResponse = {
  jobId: string;
  mode: "trigger" | "local";
};

export type ResearchJobStatusResponse = {
  job: JobRecord;
};
