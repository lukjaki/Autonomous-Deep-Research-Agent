import { mockScrapeUrl, mockSendReport, mockWebSearch } from "@/lib/tools/mock";
import type { ScrapeUrlTool, SearchResult, SendReportTool, ToolLogger, Toolset, WebSearchTool } from "@/lib/tools/types";

type TavilySearchResponse = {
  results?: Array<{
    url?: string;
    title?: string;
    content?: string;
  }>;
};

type FirecrawlScrapeResponse = {
  success?: boolean;
  data?: {
    markdown?: string;
    content?: string;
  };
};

type ResendEmailResponse = {
  id?: string;
  message?: string;
};

type ProviderConfig = {
  tavilyApiKey?: string;
  firecrawlApiKey?: string;
  resendApiKey?: string;
  resendFrom?: string;
  logger?: ToolLogger;
};

const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_RESEND_FROM = "Research Agent <onboarding@resend.dev>";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeoutId);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

async function postJson<TResponse>(url: string, body: Record<string, unknown>, headers: Record<string, string>, label: string): Promise<TResponse> {
  const response = await withTimeout(
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers
      },
      body: JSON.stringify(body)
    }),
    DEFAULT_TIMEOUT_MS,
    label
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`${label} request failed with ${response.status}: ${errorText.slice(0, 500)}`);
  }

  return (await response.json()) as TResponse;
}

function mapTavilyResult(result: NonNullable<TavilySearchResponse["results"]>[number]): SearchResult | null {
  if (!result.url) return null;
  return {
    url: result.url,
    title: result.title?.trim() || result.url,
    snippet: result.content?.trim() || "No snippet available."
  };
}

function createTavilySearchTool(tavilyApiKey: string): WebSearchTool {
  return createTavilySearchToolWithLogger(tavilyApiKey);
}

function createTavilySearchToolWithLogger(tavilyApiKey: string, logger?: ToolLogger): WebSearchTool {
  return async (query: string): Promise<SearchResult[]> => {
    await logger?.({
      scope: "tool",
      level: "debug",
      message: "Starting Tavily web search",
      metadata: { query }
    });
    try {
      const response = await postJson<TavilySearchResponse>(
        "https://api.tavily.com/search",
        {
          api_key: tavilyApiKey,
          query,
          search_depth: "basic",
          max_results: 5,
          include_answer: false,
          include_raw_content: false
        },
        {},
        "Tavily search"
      );

      const mapped = (response.results ?? []).map(mapTavilyResult).filter((item): item is SearchResult => Boolean(item));
      if (mapped.length === 0) {
        throw new Error("No Tavily search results returned");
      }
      await logger?.({
        scope: "tool",
        level: "info",
        message: "Tavily web search completed",
        metadata: { query, resultCount: mapped.length }
      });
      return mapped;
    } catch (error) {
      await logger?.({
        scope: "tool",
        level: "warn",
        message: "Tavily search failed, using mock fallback",
        metadata: { query, error: errorMessage(error) }
      });
      console.warn("Tavily search failed, falling back to mock search", error);
      return mockWebSearch(query);
    }
  };
}

function createFirecrawlScrapeTool(firecrawlApiKey: string): ScrapeUrlTool {
  return createFirecrawlScrapeToolWithLogger(firecrawlApiKey);
}

function createFirecrawlScrapeToolWithLogger(firecrawlApiKey: string, logger?: ToolLogger): ScrapeUrlTool {
  return async (url: string): Promise<string> => {
    await logger?.({
      scope: "tool",
      level: "debug",
      message: "Starting Firecrawl scrape",
      metadata: { url }
    });
    try {
      const response = await postJson<FirecrawlScrapeResponse>(
        "https://api.firecrawl.dev/v1/scrape",
        {
          url,
          formats: ["markdown"],
          onlyMainContent: true
        },
        {
          Authorization: `Bearer ${firecrawlApiKey}`
        },
        "Firecrawl scrape"
      );

      const markdown = response.data?.markdown ?? response.data?.content;
      if (!markdown || markdown.trim().length === 0) {
        throw new Error("No markdown content returned");
      }
      await logger?.({
        scope: "tool",
        level: "info",
        message: "Firecrawl scrape completed",
        metadata: { url, contentLength: markdown.length }
      });
      return markdown;
    } catch (error) {
      const message = errorMessage(error);
      if (message.toLowerCase().includes("do not support this site")) {
        await logger?.({
          scope: "tool",
          level: "warn",
          message: "Firecrawl does not support URL, using mock fallback",
          metadata: { url, error: message }
        });
        console.warn(`Firecrawl does not support this URL. Using mock scrape fallback for ${url}.`);
      } else {
        await logger?.({
          scope: "tool",
          level: "warn",
          message: "Firecrawl scrape failed, using mock fallback",
          metadata: { url, error: message }
        });
        console.warn(`Firecrawl scrape failed, falling back to mock scrape: ${message}`);
      }
      return mockScrapeUrl(url);
    }
  };
}

async function sendEmailWithResend(params: {
  apiKey: string;
  from: string;
  to: string;
  topic: string;
  report: string;
}): Promise<void> {
  const response = await postJson<ResendEmailResponse>(
    "https://api.resend.com/emails",
    {
      from: params.from,
      to: [params.to],
      subject: `Research Report: ${params.topic}`,
      text: params.report,
      html: `<pre>${params.report.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</pre>`
    },
    {
      Authorization: `Bearer ${params.apiKey}`
    },
    "Resend email"
  );

  if (!response.id) {
    throw new Error(`Resend did not return an email id${response.message ? `: ${response.message}` : ""}`);
  }
}

function isUnverifiedDomainError(error: unknown): boolean {
  return errorMessage(error).toLowerCase().includes("domain is not verified");
}

async function sendWebhook(url: string, payload: Record<string, unknown>): Promise<void> {
  const response = await withTimeout(
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    }),
    DEFAULT_TIMEOUT_MS,
    "Webhook delivery"
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Webhook delivery failed with ${response.status}: ${body.slice(0, 500)}`);
  }
}

function createSendReportTool(config: ProviderConfig): SendReportTool {
  return async ({ email, webhookUrl, report, topic }) => {
    if (email && config.resendApiKey) {
      try {
        await config.logger?.({
          scope: "tool",
          level: "debug",
          message: "Sending report email via Resend",
          metadata: { email, topic }
        });
        await sendEmailWithResend({
          apiKey: config.resendApiKey,
          from: config.resendFrom || DEFAULT_RESEND_FROM,
          to: email,
          topic,
          report
        });
      } catch (error) {
        if (config.resendFrom && isUnverifiedDomainError(error)) {
          try {
            console.warn("Configured RESEND_FROM domain is not verified. Retrying with onboarding sender.");
            await config.logger?.({
              scope: "provider",
              level: "warn",
              message: "Resend sender domain unverified, retrying with onboarding sender",
              metadata: { configuredFrom: config.resendFrom }
            });
            await sendEmailWithResend({
              apiKey: config.resendApiKey,
              from: DEFAULT_RESEND_FROM,
              to: email,
              topic,
              report
            });
          } catch (retryError) {
            await config.logger?.({
              scope: "tool",
              level: "warn",
              message: "Resend delivery failed after retry, using mock sender",
              metadata: { error: errorMessage(retryError) }
            });
            console.warn(`Resend delivery failed after retry, using mock sender: ${errorMessage(retryError)}`);
            await mockSendReport({ email, webhookUrl: undefined, report, topic });
          }
        } else {
          await config.logger?.({
            scope: "tool",
            level: "warn",
            message: "Resend delivery failed, using mock sender",
            metadata: { error: errorMessage(error) }
          });
          console.warn(`Resend delivery failed, using mock sender: ${errorMessage(error)}`);
          await mockSendReport({ email, webhookUrl: undefined, report, topic });
        }
      }
    } else if (email) {
      await config.logger?.({
        scope: "tool",
        level: "warn",
        message: "Email requested but RESEND_API_KEY is not configured"
      });
      console.warn("Email requested but RESEND_API_KEY is not configured. Skipping email delivery.");
    }

    if (webhookUrl) {
      try {
        await config.logger?.({
          scope: "tool",
          level: "debug",
          message: "Sending report webhook",
          metadata: { webhookUrl }
        });
        await sendWebhook(webhookUrl, {
          topic,
          report,
          deliveredAt: new Date().toISOString(),
          provider: "research-agent"
        });
        await config.logger?.({
          scope: "tool",
          level: "info",
          message: "Report webhook delivered",
          metadata: { webhookUrl }
        });
      } catch (error) {
        await config.logger?.({
          scope: "tool",
          level: "warn",
          message: "Webhook delivery failed, using mock sender",
          metadata: { webhookUrl, error: errorMessage(error) }
        });
        console.warn(`Webhook delivery failed, using mock sender: ${errorMessage(error)}`);
        await mockSendReport({ email: undefined, webhookUrl, report, topic });
      }
    }

    await config.logger?.({
      scope: "tool",
      level: "info",
      message: "Report delivery stage finished",
      metadata: {
        emailRequested: Boolean(email),
        webhookRequested: Boolean(webhookUrl)
      }
    });
  };
}

export function createProviderToolset(config: ProviderConfig): Toolset {
  return {
    webSearch: config.tavilyApiKey ? createTavilySearchToolWithLogger(config.tavilyApiKey, config.logger) : mockWebSearch,
    scrapeUrl: config.firecrawlApiKey ? createFirecrawlScrapeToolWithLogger(config.firecrawlApiKey, config.logger) : mockScrapeUrl,
    sendReport: createSendReportTool(config)
  };
}
