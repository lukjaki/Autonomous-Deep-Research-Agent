import type { SearchResult, SendReportTool, Toolset } from "@/lib/tools/types";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSearchResults(query: string): SearchResult[] {
  const q = encodeURIComponent(query.toLowerCase().replace(/\s+/g, "-"));
  return [
    {
      url: `https://example.com/research/${q}-market-overview`,
      title: `Market overview for ${query}`,
      snippet: `Overview and growth data related to ${query}.`
    },
    {
      url: `https://example.com/research/${q}-competitive-landscape`,
      title: `Competitor landscape for ${query}`,
      snippet: `Product positioning and pricing discussion for ${query}.`
    },
    {
      url: `https://example.com/research/${q}-regional-insights`,
      title: `Regional insights for ${query}`,
      snippet: `Regional demand and market constraints for ${query}.`
    }
  ];
}

export async function mockWebSearch(query: string): Promise<SearchResult[]> {
  await sleep(120);
  return buildSearchResults(query);
}

export async function mockScrapeUrl(url: string): Promise<string> {
  await sleep(100);
  return [
    `# Source Snapshot`,
    "",
    `URL: ${url}`,
    "",
    "This scraped markdown contains product, competitor, and pricing references,",
    "plus adoption trends and regional constraints useful for synthesis."
  ].join("\n");
}

export const mockSendReport: SendReportTool = async ({ email, webhookUrl, report, topic }) => {
  await sleep(80);
  if (!email && !webhookUrl) return;

  // Replace with Resend and/or webhook dispatch in production.
  console.info("send_report", {
    topic,
    email,
    webhookUrl,
    reportLength: report.length
  });
};

export function createMockToolset(): Toolset {
  return {
    webSearch: mockWebSearch,
    scrapeUrl: mockScrapeUrl,
    sendReport: mockSendReport
  };
}
