import { createProviderToolset } from "@/lib/tools/providers";
import type { Toolset } from "@/lib/tools/types";

export function createToolset(): Toolset {
  return createProviderToolset({
    tavilyApiKey: process.env.TAVILY_API_KEY,
    firecrawlApiKey: process.env.FIRECRAWL_API_KEY,
    resendApiKey: process.env.RESEND_API_KEY,
    resendFrom: process.env.RESEND_FROM
  });
}
