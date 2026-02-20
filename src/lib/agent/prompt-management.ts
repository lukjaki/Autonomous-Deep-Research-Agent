import { getLangfuseClient } from "@/lib/langfuse/client";

type PromptVariables = Record<string, string | number | boolean | undefined | null>;
const missingPrompts = new Set<string>();

function interpolate(template: string, variables: PromptVariables): string {
  return Object.entries(variables).reduce((acc, [key, value]) => {
    const normalized = value === undefined || value === null ? "" : String(value);
    return acc.replaceAll(`{{${key}}}`, normalized);
  }, template);
}

function stringifyVariables(variables: PromptVariables): Record<string, string> {
  return Object.fromEntries(
    Object.entries(variables).map(([key, value]) => [key, value === undefined || value === null ? "" : String(value)])
  );
}

export async function getManagedPrompt(name: string, fallback: string, variables: PromptVariables = {}): Promise<string> {
  if (missingPrompts.has(name)) {
    return interpolate(fallback, variables);
  }

  const langfuse = await getLangfuseClient();
  if (!langfuse?.getPrompt) {
    return interpolate(fallback, variables);
  }

  try {
    const prompt = (await langfuse.getPrompt(name, undefined, {
      cacheTtlSeconds: 60,
      label: process.env.LANGFUSE_PROMPT_LABEL ?? "production",
      fallback
    })) as {
      compile?: (vars?: Record<string, string>) => string;
      prompt?: string;
    };

    if (typeof prompt?.compile === "function") {
      return prompt.compile(stringifyVariables(variables));
    }
    if (typeof prompt?.prompt === "string") {
      return interpolate(prompt.prompt, variables);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.toLowerCase().includes("prompt not found")) {
      missingPrompts.add(name);
      console.warn(`Langfuse prompt "${name}" not found. Using local fallback template.`);
    } else {
      console.warn(`Langfuse prompt lookup failed for "${name}", using fallback: ${message}`);
    }
  }

  return interpolate(fallback, variables);
}
