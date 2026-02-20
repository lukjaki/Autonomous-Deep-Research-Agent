import { Langfuse } from "langfuse";

export type LangfuseClientLike = Langfuse;

const globalForLangfuse = globalThis as unknown as {
  __langfuseClient?: LangfuseClientLike | null;
  __langfuseInitAttempted?: boolean;
};

export async function getLangfuseClient(): Promise<LangfuseClientLike | null> {
  if (globalForLangfuse.__langfuseInitAttempted) {
    return globalForLangfuse.__langfuseClient ?? null;
  }

  globalForLangfuse.__langfuseInitAttempted = true;

  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const secretKey = process.env.LANGFUSE_SECRET_KEY;
  if (!publicKey || !secretKey) {
    globalForLangfuse.__langfuseClient = null;
    return null;
  }

  globalForLangfuse.__langfuseClient = new Langfuse({
    publicKey,
    secretKey,
    baseUrl: process.env.LANGFUSE_BASE_URL
  });
  return globalForLangfuse.__langfuseClient;
}
