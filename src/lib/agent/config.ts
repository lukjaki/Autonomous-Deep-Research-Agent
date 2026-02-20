import type { ResearchRequest } from "@/lib/contracts/research";

type DepthProfile = {
  maxIterations: number;
  minAverageRelevance: number;
  minSourceCount: number;
};

const DEPTH_PROFILE: Record<ResearchRequest["depth"], DepthProfile> = {
  shallow: {
    maxIterations: 2,
    minAverageRelevance: 0.55,
    minSourceCount: 3
  },
  deep: {
    maxIterations: 5,
    minAverageRelevance: 0.7,
    minSourceCount: 8
  }
};

export function getDepthProfile(depth: ResearchRequest["depth"]): DepthProfile {
  return DEPTH_PROFILE[depth];
}
