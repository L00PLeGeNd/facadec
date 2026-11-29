import { compileCatalog } from "../compile/compileCatalog.js";
import { selectTools } from "../compile/passes/select.js";

import type { BenchmarkReport, BenchmarkTask, BenchmarkTaskResult, CatalogTool } from "../types.js";

export function runBenchmark(catalog: CatalogTool[], tasks: BenchmarkTask[], limit = 5): BenchmarkReport {
  const rawToolCount = catalog.length;
  const rawTokenEstimate = estimateRawCatalogTokens(catalog);

  const taskResults = tasks.map((task) => runTaskBenchmark(task, catalog, limit));
  const compiledTokenEstimate = average(taskResults.map((result) => result.compiledTokenEstimate));

  return {
    summary: {
      taskCount: taskResults.length,
      rawToolCount,
      rawTokenEstimate,
      compiledTokenEstimate,
      rawHitCount: taskResults.filter((result) => result.rawHit).length,
      compiledHitCount: taskResults.filter((result) => result.compiledHit).length
    },
    tasks: taskResults
  };
}

function runTaskBenchmark(task: BenchmarkTask, catalog: CatalogTool[], limit: number): BenchmarkTaskResult {
  const rawSelection = selectTools(task.query, catalog, limit);
  const compiled = compileCatalog(task.query, catalog, limit);

  const rawTopToolIds = rawSelection.map((tool) => tool.id);
  const compiledUnderlyingToolIds = unique(
    compiled.tools.flatMap((tool) => tool.underlyingToolIds)
  );

  return {
    taskId: task.id,
    query: task.query,
    expectedToolNames: task.expectedToolNames,
    rawTopToolIds,
    compiledUnderlyingToolIds,
    rawHit: hitsExpected(task.expectedToolNames, rawTopToolIds),
    compiledHit: hitsExpected(task.expectedToolNames, compiledUnderlyingToolIds),
    rawTokenEstimate: estimateRawCatalogTokens(catalog),
    compiledTokenEstimate: estimateCompiledSurfaceTokens(compiled)
  };
}

function hitsExpected(expected: string[], actualIds: string[]): boolean {
  return expected.some((token) => actualIds.some((id) => id.includes(token)));
}

function estimateRawCatalogTokens(catalog: CatalogTool[]): number {
  return estimateTextTokens(
    JSON.stringify(
      catalog.map((tool) => ({
        id: tool.id,
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema
      }))
    )
  );
}

function estimateCompiledSurfaceTokens(compiled: ReturnType<typeof compileCatalog>): number {
  return estimateTextTokens(
    JSON.stringify(
      compiled.facadeTools.map((tool) => ({
        id: tool.id,
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema
      }))
    )
  );
}

function estimateTextTokens(value: string): number {
  return Math.ceil(value.length / 4);
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
