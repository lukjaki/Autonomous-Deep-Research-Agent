import type { AgentState, GatheredInfo, ResearchRequest } from "@/lib/contracts/research";

export type SearchResult = {
  url: string;
  title: string;
  snippet: string;
};

export type WebSearchTool = (query: string) => Promise<SearchResult[]>;
export type ScrapeUrlTool = (url: string) => Promise<string>;
export type SendReportTool = (params: {
  email?: string;
  webhookUrl?: string;
  report: string;
  topic: string;
}) => Promise<void>;

export type ToolLogEntry = {
  scope: "tool" | "provider";
  level: "debug" | "info" | "warn" | "error";
  message: string;
  metadata?: Record<string, unknown>;
};

export type ToolLogger = (entry: ToolLogEntry) => Promise<void> | void;

export type Toolset = {
  webSearch: WebSearchTool;
  scrapeUrl: ScrapeUrlTool;
  sendReport: SendReportTool;
};

export type PersistenceAdapter = {
  persist(jobId: string, state: AgentState): Promise<void>;
  fail(jobId: string, state: AgentState, error: string): Promise<void>;
  complete(jobId: string, state: AgentState): Promise<void>;
};

export type AgentRuntime = {
  jobId: string;
  request: ResearchRequest;
  tools: Toolset;
  persistence: PersistenceAdapter;
};

export type CriticOutput = {
  isSufficient: boolean;
  averageRelevance: number;
  missingAngles: string[];
};

export type ReportSection = {
  title: string;
  content: string;
};

export type WriterOutput = {
  report: string;
  sections: ReportSection[];
  citations: GatheredInfo[];
};
