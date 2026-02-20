"use client";

import { useState } from "react";
import type { CreateResearchJobResponse } from "@/lib/contracts/api";
import { ResearchProgress } from "@/components/research-progress";

type Depth = "shallow" | "deep";

export function ResearchAgentClient() {
  const [topic, setTopic] = useState("");
  const [depth, setDepth] = useState<Depth>("shallow");
  const [email, setEmail] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          depth,
          email: email || undefined,
          webhookUrl: webhookUrl || undefined
        })
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || `Request failed (${response.status})`);
      }

      const data = (await response.json()) as CreateResearchJobResponse;
      setJobId(data.jobId);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to submit job");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <section className="panel">
        <h2>Start Research</h2>
        <form onSubmit={onSubmit}>
          <div className="row">
            <label htmlFor="topic">Topic</label>
            <input
              id="topic"
              required
              minLength={5}
              placeholder="Competitor analysis for Tidio in LATAM"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
            />
          </div>
          <div className="row">
            <label htmlFor="depth">Depth</label>
            <select id="depth" value={depth} onChange={(event) => setDepth(event.target.value as Depth)}>
              <option value="shallow">Shallow</option>
              <option value="deep">Deep</option>
            </select>
          </div>
          <div className="row">
            <label htmlFor="email">Email (optional)</label>
            <input id="email" type="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="row">
            <label htmlFor="webhook">Webhook URL (optional)</label>
            <input
              id="webhook"
              type="url"
              placeholder="https://example.com/hooks/research"
              value={webhookUrl}
              onChange={(event) => setWebhookUrl(event.target.value)}
            />
          </div>
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Run Research"}
          </button>
        </form>
        {error ? <p className="muted">Error: {error}</p> : null}
      </section>

      {isSubmitting && !jobId ? <p className="muted">Initializing Agent...</p> : null}
      {jobId ? <ResearchProgress jobId={jobId} /> : null}
    </>
  );
}
