import { getDepthProfile } from "@/lib/agent/config";
import type { AgentState, GatheredInfo, ResearchRequest } from "@/lib/contracts/research";
import type { AgentRuntime, CriticOutput, WriterOutput } from "@/lib/tools/types";

function dedupeUrls(items: GatheredInfo[]): GatheredInfo[] {
  const byUrl = new Map<string, GatheredInfo>();
  for (const item of items) {
    const existing = byUrl.get(item.source);
    if (!existing || item.relevance_score > existing.relevance_score) {
      byUrl.set(item.source, item);
    }
  }
  return [...byUrl.values()];
}

function scoreRelevance(query: string, content: string): number {
  const queryTerms = new Set(
    query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2)
  );
  const body = content.toLowerCase();
  const hits = [...queryTerms].filter((term) => body.includes(term)).length;
  if (queryTerms.size === 0) return 0;
  return Math.min(1, hits / queryTerms.size);
}

function createBasePlan(topic: string): string[] {
  return [
    `${topic} market overview and growth trends`,
    `${topic} competitor landscape and positioning`,
    `${topic} pricing, product differentiation, and customer segments`,
    `${topic} regional demand signals and expansion risks`
  ];
}

function createRefinedPlan(topic: string, gathered: GatheredInfo[], iteration: number): string[] {
  const lowSignalSources = gathered.filter((item) => item.relevance_score < 0.6).length;
  const emphasis =
    lowSignalSources > 0 ? "high-signal primary sources and quantified metrics" : "recent updates";

  return [
    `${topic} ${emphasis}`,
    `${topic} customer sentiment and adoption barriers`,
    `${topic} go-to-market strategies by key competitors`,
    `${topic} regulatory and localization constraints`
  ].map((query) => `${query} (iteration ${iteration + 1})`);
}

export function initializeState(request: ResearchRequest): AgentState {
  return {
    query: request.topic,
    plan: [],
    gathered_info: [],
    iteration_count: 0,
    status: "planning"
  };
}

export async function plannerNode(state: AgentState): Promise<AgentState> {
  const nextPlan =
    state.iteration_count === 0
      ? createBasePlan(state.query)
      : createRefinedPlan(state.query, state.gathered_info, state.iteration_count);

  return {
    ...state,
    plan: nextPlan,
    status: "planning"
  };
}

export async function executorNode(runtime: AgentRuntime, state: AgentState): Promise<AgentState> {
  const collected = [...state.gathered_info];

  for (const query of state.plan) {
    const results = await runtime.tools.webSearch(query);
    for (const result of results.slice(0, 3)) {
      const markdown = await runtime.tools.scrapeUrl(result.url);
      collected.push({
        source: result.url,
        content: markdown,
        relevance_score: scoreRelevance(state.query, `${result.title}\n${result.snippet}\n${markdown}`)
      });
    }
  }

  return {
    ...state,
    gathered_info: dedupeUrls(collected),
    status: "researching"
  };
}

export function criticNode(request: ResearchRequest, state: AgentState): CriticOutput {
  const profile = getDepthProfile(request.depth);
  const sourceCount = state.gathered_info.length;
  const avg =
    sourceCount === 0
      ? 0
      : state.gathered_info.reduce((sum, item) => sum + item.relevance_score, 0) / sourceCount;

  const missingAngles: string[] = [];
  if (avg < profile.minAverageRelevance) {
    missingAngles.push("insufficient relevance confidence");
  }
  if (sourceCount < profile.minSourceCount) {
    missingAngles.push("insufficient source count");
  }

  return {
    isSufficient: missingAngles.length === 0,
    averageRelevance: avg,
    missingAngles
  };
}

function buildFindings(state: AgentState): string[] {
  return state.gathered_info
    .slice()
    .sort((a, b) => b.relevance_score - a.relevance_score)
    .slice(0, 8)
    .map((item, idx) => {
      const preview = item.content.replace(/\s+/g, " ").slice(0, 240);
      return `${idx + 1}. ${preview}...`;
    });
}

export function writerNode(request: ResearchRequest, state: AgentState): WriterOutput {
  const findings = buildFindings(state);
  const sources = state.gathered_info
    .slice()
    .sort((a, b) => b.relevance_score - a.relevance_score)
    .map((source, idx) => `${idx + 1}. [${source.source}](${source.source}) (relevance: ${source.relevance_score.toFixed(2)})`)
    .join("\n");

  const report = [
    `# Research Report: ${request.topic}`,
    "",
    "## Executive Summary",
    `This report synthesizes ${state.gathered_info.length} collected sources across ${state.iteration_count + 1} research iteration(s).`,
    "",
    "## Research Findings",
    findings.length > 0 ? findings.join("\n") : "No findings were gathered.",
    "",
    "## Methodology",
    "- Planner generated and refined targeted sub-queries.",
    "- Executor performed search + scrape loops against each sub-query.",
    "- Critic validated source relevance and coverage thresholds before writing.",
    "",
    "## Sources",
    sources || "No sources.",
    "",
    "## Limits & Next Questions",
    "- Validate findings against first-party datasets when available.",
    "- Re-run with deep mode for broader coverage and stronger confidence."
  ].join("\n");

  return {
    report,
    sections: [
      { title: "Executive Summary", content: `Collected ${state.gathered_info.length} sources.` },
      { title: "Research Findings", content: findings.join("\n") || "No findings." },
      { title: "Methodology", content: "Planner -> Executor -> Critic -> Writer loop." }
    ],
    citations: state.gathered_info
  };
}
