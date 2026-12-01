import type { MeanStdev } from "./stats.js";
import type { SelectStrategy } from "../retrieve/selectTools.js";

export type BenchmarkArm = "raw" | "lazy" | "facadec_rules" | "facadec_hybrid";

export interface TokenBreakdown {
  exposure: number;
  discovery: number;
  describe: number;
  call: number;
  total: number;
}

export interface ArmTaskResult {
  arm: BenchmarkArm;
  taskId: string;
  query: string;
  retrievedIds: string[];
  hit: boolean;
  precisionAtK: number;
  reciprocalRank: number;
  wrongTop1: boolean;
  tokens: TokenBreakdown;
  latencyMs: number;
  executionSuccess: boolean;
}

export interface ArmSummary {
  arm: BenchmarkArm;
  taskCount: number;
  hitRate: MeanStdev;
  mrr: MeanStdev;
  precisionAtK: MeanStdev;
  wrongTop1Rate: MeanStdev;
  tokenCost: MeanStdev;
  latencyMs: MeanStdev;
  executionSuccessRate: MeanStdev;
}

export interface ComparisonBenchmarkReport {
  meta: {
    tokenizer: string;
    catalogSize: number;
    taskCount: number;
    k: number;
    runs: number;
    selectStrategies: Record<string, SelectStrategy | "n/a">;
  };
  arms: ArmSummary[];
  tasks: ArmTaskResult[];
}
