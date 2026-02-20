import { google } from "@ai-sdk/google";
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { generateObject, generateText } from "ai";
import { z } from "zod";
import { criticNode, executorNode, plannerNode, writerNode } from "@/lib/agent/nodes";
import { getManagedPrompt } from "@/lib/agent/prompt-management";
import { GatheredInfoSchema, type AgentState } from "@/lib/contracts/research";
import type { AgentRuntime, CriticOutput } from "@/lib/tools/types";

const PlannerStepInputSchema = z.object({
  topic: z.string(),
  depth: z.enum(["shallow", "deep"]),
  iteration: z.number(),
  previousGatheredInfo: z.array(GatheredInfoSchema)
});

const PlannerStepOutputSchema = z.object({
  plan: z.array(z.string()).min(3).max(6)
});
type PlannerStepInput = z.infer<typeof PlannerStepInputSchema>;

const ExecutorStepOutputSchema = z.object({
  plan: z.array(z.string()).min(1),
  gatheredInfo: z.array(GatheredInfoSchema)
});

const CriticSchema = z.object({
  isSufficient: z.boolean(),
  averageRelevance: z.number(),
  missingAngles: z.array(z.string())
});

const CriticStepOutputSchema = z.object({
  plan: z.array(z.string()).min(1),
  gatheredInfo: z.array(GatheredInfoSchema),
  critique: CriticSchema,
  shouldWrite: z.boolean()
});

const IterationOutputSchema = z.object({
  plan: z.array(z.string()).min(1),
  gatheredInfo: z.array(GatheredInfoSchema),
  critique: CriticSchema,
  finalReport: z.string().optional()
});

const DEFAULT_PLANNER_PROMPT = `
You are a research planning agent.

Topic: {{topic}}
Depth: {{depth}}
Iteration: {{iteration}}
Known sources: {{existingSources}}

Return 3-6 concise search queries in JSON using the "plan" array.
Focus on high-signal, evidence-oriented and diverse angles.
`.trim();

const DEFAULT_WRITER_PROMPT = `
Write a markdown report for the topic "{{topic}}".

The report must include these headings:
- ## Executive Summary
- ## Research Findings
- ## Methodology
- ## Sources
- ## Limits & Next Questions

Use the findings below and cite sources as markdown links in the Sources section.

Findings:
{{findings}}
`.trim();

const GEMINI_FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"] as const;

function getGeminiModelCandidates(): string[] {
  const fromEnv = process.env.GEMINI_MODEL?.trim();
  const fromEnvFallbacks = (process.env.GEMINI_MODEL_FALLBACKS ?? "")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);

  return [...new Set([fromEnv, ...fromEnvFallbacks, ...GEMINI_FALLBACK_MODELS].filter((model): model is string => Boolean(model)))];
}

function isModelUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toLowerCase();
  return (
    normalized.includes("no longer available to new users") ||
    normalized.includes("model not found") ||
    normalized.includes("unsupported model")
  );
}

async function generatePlanWithGemini(prompt: string): Promise<string[]> {
  const candidates = getGeminiModelCandidates();
  let lastError: unknown;

  for (const modelName of candidates) {
    try {
      const { object } = await generateObject({
        model: google(modelName),
        schema: PlannerStepOutputSchema,
        prompt
      });
      return sanitizePlan(object.plan);
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      if (!isModelUnavailableError(error)) {
        throw error;
      }
      console.warn(`Gemini model "${modelName}" unavailable for planner, trying next model: ${message}`);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Failed to generate plan with all configured Gemini models");
}

async function generateReportWithGemini(prompt: string): Promise<string> {
  const candidates = getGeminiModelCandidates();
  let lastError: unknown;

  for (const modelName of candidates) {
    try {
      const { text } = await generateText({
        model: google(modelName),
        prompt
      });
      return text.trim();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      if (!isModelUnavailableError(error)) {
        throw error;
      }
      console.warn(`Gemini model "${modelName}" unavailable for writer, trying next model: ${message}`);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Failed to generate report with all configured Gemini models");
}

function toCompactEvidence(state: AgentState): string {
  return state.gathered_info
    .slice(0, 12)
    .map((item, idx) => {
      const preview = item.content.replace(/\s+/g, " ").slice(0, 320);
      return `${idx + 1}. [${item.source}] (${item.relevance_score.toFixed(2)}): ${preview}`;
    })
    .join("\n");
}

function sanitizePlan(plan: string[]): string[] {
  const unique = [...new Set(plan.map((item) => item.trim()).filter(Boolean))];
  return unique.slice(0, 6);
}

async function runFallbackIteration(runtime: AgentRuntime, state: AgentState, attempt: number, maxIterations: number): Promise<OrchestratedIteration> {
  const planned = await plannerNode({
    ...state,
    status: "planning",
    iteration_count: attempt
  });

  const researched = await executorNode(runtime, {
    ...planned,
    status: "researching",
    iteration_count: attempt
  });

  const critique = criticNode(runtime.request, {
    ...researched,
    status: "critiquing",
    iteration_count: attempt
  });

  const shouldWrite = critique.isSufficient || attempt >= maxIterations;
  const finalReport = shouldWrite ? writerNode(runtime.request, researched).report : undefined;

  return {
    provider: "fallback",
    plan: planned.plan,
    gatheredInfo: researched.gathered_info,
    critique,
    finalReport
  };
}

export type OrchestratedIteration = {
  provider: "mastra" | "fallback";
  plan: string[];
  gatheredInfo: AgentState["gathered_info"];
  critique: CriticOutput;
  finalReport?: string;
};

export async function runOrchestratedIteration(
  runtime: AgentRuntime,
  state: AgentState,
  attempt: number,
  maxIterations: number
): Promise<OrchestratedIteration> {
  try {
    const plannerStep = createStep({
      id: "planner",
      inputSchema: PlannerStepInputSchema,
      outputSchema: PlannerStepOutputSchema,
      execute: async ({ inputData }) => {
        const plannerPrompt = await getManagedPrompt("research-planner", DEFAULT_PLANNER_PROMPT, {
          topic: inputData.topic,
          depth: inputData.depth,
          iteration: inputData.iteration + 1,
          existingSources: inputData.previousGatheredInfo.length
        });

        return {
          plan: await generatePlanWithGemini(plannerPrompt)
        };
      }
    });

    const executorStep = createStep({
      id: "executor",
      inputSchema: PlannerStepOutputSchema,
      outputSchema: ExecutorStepOutputSchema,
      execute: async ({ inputData, getInitData }) => {
        const init = getInitData<PlannerStepInput>();
        const nextState = await executorNode(runtime, {
          query: init.topic,
          plan: sanitizePlan(inputData.plan),
          gathered_info: init.previousGatheredInfo,
          iteration_count: init.iteration,
          status: "researching"
        });

        return {
          plan: nextState.plan,
          gatheredInfo: nextState.gathered_info
        };
      }
    });

    const criticStep = createStep({
      id: "critic",
      inputSchema: ExecutorStepOutputSchema,
      outputSchema: CriticStepOutputSchema,
      execute: async ({ inputData, getInitData }) => {
        const init = getInitData<PlannerStepInput>();
        const critique = criticNode(runtime.request, {
          query: init.topic,
          plan: inputData.plan,
          gathered_info: inputData.gatheredInfo,
          iteration_count: init.iteration,
          status: "critiquing"
        });

        return {
          plan: inputData.plan,
          gatheredInfo: inputData.gatheredInfo,
          critique,
          shouldWrite: critique.isSufficient || init.iteration >= maxIterations
        };
      }
    });

    const writerStep = createStep({
      id: "writer",
      inputSchema: CriticStepOutputSchema,
      outputSchema: IterationOutputSchema,
      execute: async ({ inputData, getInitData }) => {
        if (!inputData.shouldWrite) {
          return {
            plan: inputData.plan,
            gatheredInfo: inputData.gatheredInfo,
            critique: inputData.critique
          };
        }

        const init = getInitData<PlannerStepInput>();
        const evidence = toCompactEvidence({
          query: init.topic,
          plan: inputData.plan,
          gathered_info: inputData.gatheredInfo,
          iteration_count: init.iteration,
          status: "writing"
        });
        const writerPrompt = await getManagedPrompt("research-writer", DEFAULT_WRITER_PROMPT, {
          topic: init.topic,
          findings: evidence
        });
        return {
          plan: inputData.plan,
          gatheredInfo: inputData.gatheredInfo,
          critique: inputData.critique,
          finalReport: await generateReportWithGemini(writerPrompt)
        };
      }
    });

    const workflow = createWorkflow({
      id: `research-iteration-${runtime.jobId}-${attempt}`,
      inputSchema: PlannerStepInputSchema,
      outputSchema: IterationOutputSchema
    })
      .then(plannerStep)
      .then(executorStep)
      .then(criticStep)
      .then(writerStep)
      .commit();

    const run = await workflow.createRun();
    const result = await run.start({
      inputData: {
        topic: state.query,
        depth: runtime.request.depth,
        iteration: attempt,
        previousGatheredInfo: state.gathered_info
      }
    });

    if (result.status !== "success") {
      throw new Error(`Mastra workflow finished with non-success status: ${result.status}`);
    }

    const output = IterationOutputSchema.parse(result.result);

    return {
      provider: "mastra",
      plan: output.plan,
      gatheredInfo: output.gatheredInfo,
      critique: output.critique,
      finalReport: output.finalReport
    };
  } catch (error) {
    console.warn("Mastra orchestration failed, falling back to deterministic orchestration", error);
    return runFallbackIteration(runtime, state, attempt, maxIterations);
  }
}
