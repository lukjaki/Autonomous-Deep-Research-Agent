"use client";

import { useState } from "react";
import useSWR from "swr";
import type { ResearchJobLogsResponse, ResearchJobStatusResponse } from "@/lib/contracts/api";

const fetcher = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load job status (${res.status})`);
  }
  return (await res.json()) as T;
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

function formatMetadata(metadata: Record<string, unknown> | undefined): string {
  if (!metadata) return "";
  return JSON.stringify(metadata, null, 2);
}

export function ResearchProgress({ jobId }: Props) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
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

  const { data: logsData } = useSWR<ResearchJobLogsResponse>(
    isDrawerOpen ? `/api/research/${jobId}/logs` : null,
    fetcher,
    {
      refreshInterval: (response) => {
        const status = data?.job.state.status;
        if (status === "completed" || status === "failed") return 0;
        return response ? 1_500 : 2_500;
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
      <button type="button" className="logs-trigger" onClick={() => setIsDrawerOpen(true)}>
        Open Logs
      </button>
      {job.error ? <p className="muted">Error: {job.error}</p> : null}
      {state.final_report ? <article className="report">{state.final_report}</article> : null}

      {isDrawerOpen ? (
        <aside className="logs-drawer" role="dialog" aria-label="Agent logs">
          <div className="logs-drawer-header">
            <h4>Agent Logs</h4>
            <button type="button" onClick={() => setIsDrawerOpen(false)}>
              Close
            </button>
          </div>
          <p className="muted">Live execution events, model calls, and tool/provider activity.</p>
          <div className="logs-list">
            {(logsData?.logs ?? []).length === 0 ? <p className="muted">No logs yet.</p> : null}
            {(logsData?.logs ?? [])
              .slice()
              .reverse()
              .map((log) => (
                <article key={log.id} className={`log-entry log-${log.level}`}>
                  <div className="log-topline">
                    <span className="log-scope">{log.scope}</span>
                    <span className="log-time">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="log-message">{log.message}</p>
                  {log.metadata ? <pre className="log-metadata">{formatMetadata(log.metadata)}</pre> : null}
                </article>
              ))}
          </div>
        </aside>
      ) : null}
    </section>
  );
}
