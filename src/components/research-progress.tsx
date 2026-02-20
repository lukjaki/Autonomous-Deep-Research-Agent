"use client";

import useSWR from "swr";
import type { ResearchJobStatusResponse } from "@/lib/contracts/api";

const fetcher = async (url: string): Promise<ResearchJobStatusResponse> => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load job status (${res.status})`);
  }
  return (await res.json()) as ResearchJobStatusResponse;
};

function statusLabel(status: string): string {
  switch (status) {
    case "planning":
      return "Agent is planning research queries...";
    case "researching":
      return "Agent is reading and extracting sources...";
    case "critiquing":
      return "Agent is validating quality and coverage...";
    case "writing":
      return "Agent is writing the report...";
    case "completed":
      return "Research completed.";
    case "failed":
      return "Research failed.";
    default:
      return "Agent is running...";
  }
}

type Props = {
  jobId: string;
};

export function ResearchProgress({ jobId }: Props) {
  const { data, error, isLoading } = useSWR<ResearchJobStatusResponse>(
    `/api/research/${jobId}`,
    fetcher,
    {
      refreshInterval: (response) => {
        const status = response?.job.state.status;
        return status === "completed" || status === "failed" ? 0 : 2_000;
      }
    }
  );

  if (isLoading) {
    return <p className="muted">Initializing Agent...</p>;
  }

  if (error || !data) {
    return <p className="muted">Unable to load progress right now.</p>;
  }

  const { job } = data;
  const state = job.state;

  return (
    <section className="panel">
      <h3>Research Progress</h3>
      <p>{statusLabel(state.status)}</p>
      <p className="muted">
        Iteration: {state.iteration_count + 1} | Sources: {state.gathered_info.length}
      </p>
      {job.error ? <p className="muted">Error: {job.error}</p> : null}
      {state.final_report ? <article className="report">{state.final_report}</article> : null}
    </section>
  );
}
