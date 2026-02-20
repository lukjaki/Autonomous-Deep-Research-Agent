"use client";

import useSWR from "swr";
import type { ResearchJobLogsResponse, ResearchJobStatusResponse } from "@/lib/contracts/api";

const fetcher = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load logs (${res.status})`);
  }
  return (await res.json()) as T;
};

function formatMetadata(metadata: Record<string, unknown> | undefined): string {
  if (!metadata) return "";
  return JSON.stringify(metadata, null, 2);
}

type Props = {
  jobId: string;
};

export function ResearchLogsViewer({ jobId }: Props) {
  const { data: statusData } = useSWR<ResearchJobStatusResponse>(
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
    `/api/research/${jobId}/logs`,
    fetcher,
    {
      refreshInterval: (response) => {
        const status = statusData?.job.state.status;
        if (status === "completed" || status === "failed") return 0;
        return response ? 1_500 : 2_500;
      }
    }
  );

  return (
    <>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem', fontSize: '0.9rem' }}>
        {'Live execution events, model calls, and tool activity from AI agents'}
      </p>
      <div className="logs-list">
        {(logsData?.logs ?? []).length === 0 ? (
          <p className="muted">{'No logs yet. Waiting for agent activity...'}</p>
        ) : null}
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
    </>
  );
}
