import type { AgentState } from "@/lib/contracts/research";

export type EvalResult = {
  pass: boolean;
  score: number;
  notes: string[];
};

export function runDeterministicReportChecks(state: AgentState): EvalResult {
  const report = state.final_report ?? "";
  const notes: string[] = [];

  if (!report.includes("## Executive Summary")) {
    notes.push("Missing Executive Summary section.");
  }
  if (!report.includes("## Sources")) {
    notes.push("Missing Sources section.");
  }
  if (state.gathered_info.length === 0) {
    notes.push("No gathered sources.");
  }

  const score = Math.max(0, 1 - notes.length * 0.25);
  return {
    pass: notes.length === 0,
    score,
    notes
  };
}
