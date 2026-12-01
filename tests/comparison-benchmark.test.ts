import { describe, expect, it } from "vitest";

import { renderComparisonReport } from "../src/benchmark/renderComparison.js";
import { runComparisonBenchmark } from "../src/benchmark/runComparison.js";
import { countTokens, TOKENIZER_NAME } from "../src/benchmark/tokenizer.js";
import {
  buildSyntheticCatalog,
  syntheticRetrievalTasks
} from "../src/retrieve/syntheticCatalog.js";
import type { BenchmarkTask } from "../src/types.js";

describe("tokenizer", () => {
  it("uses gpt-tokenizer rather than char/4 estimates", () => {
    const sample = "Find and read the repository README file.";
    const tokens = countTokens(sample);
    expect(TOKENIZER_NAME).toContain("gpt-tokenizer");
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).not.toBe(Math.ceil(sample.length / 4));
  });
});

describe("runComparisonBenchmark", () => {
  it("compares four arms with full-path token costs", () => {
    const catalog = buildSyntheticCatalog(120);
    const tasks: BenchmarkTask[] = syntheticRetrievalTasks().slice(0, 6).map((task) => ({
      id: task.id,
      query: task.query,
      expectedToolNames: task.relevantToolIds
    }));

    const report = runComparisonBenchmark(catalog, tasks, { k: 5, runs: 2 });

    expect(report.meta.tokenizer).toBe(TOKENIZER_NAME);
    expect(report.arms.map((arm) => arm.arm)).toEqual([
      "raw",
      "lazy",
      "facadec_rules",
      "facadec_hybrid"
    ]);

    const raw = report.arms.find((arm) => arm.arm === "raw")!;
    const facade = report.arms.find((arm) => arm.arm === "facadec_hybrid")!;

    expect(raw.hitRate.mean).toBeGreaterThanOrEqual(0.8);
    expect(facade.hitRate.mean).toBeGreaterThanOrEqual(0.8);
    expect(facade.tokenCost.mean).toBeLessThan(raw.tokenCost.mean);
    expect(facade.executionSuccessRate.mean).toBeGreaterThan(0.8);

    const markdown = renderComparisonReport(report);
    expect(markdown).toContain("# facadec comparison benchmark");
    expect(markdown).toContain("facadec_hybrid");
    expect(markdown).toContain("Tokenizer:");
  });
});
