import { compileCatalog } from "../compile/compileCatalog.js";
import { selectTools, type SelectStrategy } from "../retrieve/selectTools.js";
import { scoreRetrievalTask } from "../retrieve/metrics.js";
import { validateToolArguments } from "../runtime/validateArgs.js";
import { dispatchMockCall } from "../runtime/dispatchMockCall.js";
import { buildDemoArgs } from "./buildDemoArgs.js";
import { meanStdev } from "./stats.js";
import { countJsonTokens, TOKENIZER_NAME } from "./tokenizer.js";
import { estimateCompiledSurfaceTokens, estimateRawCatalogTokens } from "./tokens.js";

import type {
  ArmSummary,
  ArmTaskResult,
  BenchmarkArm,
  ComparisonBenchmarkReport,
  TokenBreakdown
} from "./comparisonTypes.js";
import type { BenchmarkTask, CatalogTool } from "../types.js";

export interface RunComparisonOptions {
  k?: number;
  runs?: number;
  lazyCandidateLimit?: number;
}

const LAZY_ROUTER = {
  name: "load_tools",
  description: "Load tool definitions matching a query from the catalog.",
  inputSchema: {
    type: "object",
    properties: { query: { type: "string" }, limit: { type: "integer" } },
    required: ["query"]
  }
};

export function runComparisonBenchmark(
  catalog: CatalogTool[],
  tasks: BenchmarkTask[],
  options: RunComparisonOptions = {}
): ComparisonBenchmarkReport {
  const k = options.k ?? 5;
  const runs = Math.max(1, options.runs ?? 3);
  const lazyCandidateLimit = options.lazyCandidateLimit ?? Math.max(k * 2, 8);

  const allResults: ArmTaskResult[] = [];

  for (let run = 0; run < runs; run += 1) {
    for (const task of tasks) {
      allResults.push(runArm("raw", task, catalog, k, lazyCandidateLimit));
      allResults.push(runArm("lazy", task, catalog, k, lazyCandidateLimit));
      allResults.push(runArm("facadec_rules", task, catalog, k, lazyCandidateLimit));
      allResults.push(runArm("facadec_hybrid", task, catalog, k, lazyCandidateLimit));
    }
  }

  const arms: BenchmarkArm[] = ["raw", "lazy", "facadec_rules", "facadec_hybrid"];

  return {
    meta: {
      tokenizer: TOKENIZER_NAME,
      catalogSize: catalog.length,
      taskCount: tasks.length,
      k,
      runs,
      selectStrategies: {
        raw: "hybrid",
        lazy: "hybrid",
        facadec_rules: "rules",
        facadec_hybrid: "hybrid"
      }
    },
    arms: arms.map((arm) => summarizeArm(arm, allResults.filter((result) => result.arm === arm))),
    tasks: allResults
  };
}

function runArm(
  arm: BenchmarkArm,
  task: BenchmarkTask,
  catalog: CatalogTool[],
  k: number,
  lazyCandidateLimit: number
): ArmTaskResult {
  const started = performance.now();
  const relevantIds = expandRelevantIds(task.expectedToolNames, catalog);

  let retrievedIds: string[] = [];
  let tokens: TokenBreakdown;
  let selectedTool: CatalogTool | undefined;

  if (arm === "raw") {
    retrievedIds = selectTools(task.query, catalog, k, { strategy: "hybrid" }).map((tool) => tool.id);
    selectedTool = catalog.find((tool) => tool.id === retrievedIds[0]);
    const callTokens = measureCallTokens(selectedTool, task.query);
    tokens = {
      exposure: estimateRawCatalogTokens(catalog),
      discovery: 0,
      describe: 0,
      call: callTokens,
      total: 0
    };
  } else if (arm === "lazy") {
    const candidates = selectTools(task.query, catalog, lazyCandidateLimit, { strategy: "hybrid" });
    retrievedIds = candidates.slice(0, k).map((tool) => tool.id);
    selectedTool = catalog.find((tool) => tool.id === retrievedIds[0]);
    const loaded = candidates.map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }));
    const discovery = countJsonTokens({
      request: { name: "load_tools", arguments: { query: task.query, limit: lazyCandidateLimit } },
      response: { tools: loaded }
    });
    tokens = {
      exposure: countJsonTokens([LAZY_ROUTER]),
      discovery,
      describe: 0,
      call: measureCallTokens(selectedTool, task.query),
      total: 0
    };
  } else {
    const strategy: SelectStrategy = arm === "facadec_rules" ? "rules" : "hybrid";
    const selected = selectTools(task.query, catalog, k, { strategy });
    const compiled = compileCatalog(task.query, catalog, { limit: k, selected });
    retrievedIds = unique(compiled.tools.flatMap((tool) => tool.underlyingToolIds));
    selectedTool = catalog.find((tool) => tool.id === retrievedIds[0]);

    const searchPayload = {
      request: { name: "search_tools", arguments: { query: task.query, limit: k } },
      response: {
        matches: selected.map((tool) => ({
          id: tool.id,
          name: tool.name,
          score: tool.score,
          compiledId: compiled.tools.find((item) => item.underlyingToolIds.includes(tool.id))?.id
        }))
      }
    };

    const topCompiled = compiled.tools[0];
    const describePayload = topCompiled
      ? {
          request: { name: "describe_tool", arguments: { id: topCompiled.id } },
          response: {
            kind: "compiled",
            tool: topCompiled,
            underlying: selectedTool
          }
        }
      : { request: {}, response: {} };

    tokens = {
      exposure: estimateCompiledSurfaceTokens(compiled),
      discovery: countJsonTokens(searchPayload),
      describe: countJsonTokens(describePayload),
      call: measureCallTokens(selectedTool, task.query),
      total: 0
    };
  }

  tokens.total = tokens.exposure + tokens.discovery + tokens.describe + tokens.call;
  const latencyMs = performance.now() - started;
  const scored = scoreRetrievalTask(
    { id: task.id, query: task.query, relevantToolIds: relevantIds },
    retrievedIds,
    k
  );

  return {
    arm,
    taskId: task.id,
    query: task.query,
    retrievedIds,
    hit: scored.hit,
    precisionAtK: scored.precisionAtK,
    reciprocalRank: scored.reciprocalRank,
    wrongTop1: scored.wrongTop1,
    tokens,
    latencyMs,
    executionSuccess: probeExecution(selectedTool, task.query)
  };
}

function measureCallTokens(tool: CatalogTool | undefined, query: string): number {
  if (!tool) {
    return 0;
  }
  const args = buildDemoArgs(tool, query);
  return countJsonTokens({
    request: { name: "call_tool", arguments: { id: tool.id, arguments: args } },
    response: { resolvedToolId: tool.id, ok: true }
  });
}

function probeExecution(tool: CatalogTool | undefined, query: string): boolean {
  if (!tool) {
    return false;
  }
  try {
    const args = buildDemoArgs(tool, query);
    validateToolArguments(tool.id, tool.inputSchema, args);
    void dispatchMockCall(tool, args);
    return true;
  } catch {
    return false;
  }
}

function expandRelevantIds(expectedToolNames: string[], catalog: CatalogTool[]): string[] {
  const ids = new Set<string>();
  for (const expected of expectedToolNames) {
    for (const tool of catalog) {
      if (
        tool.id === expected ||
        tool.name === expected ||
        tool.id.includes(expected) ||
        tool.name.includes(expected)
      ) {
        ids.add(tool.id);
      }
    }
  }
  return [...ids];
}

function summarizeArm(arm: BenchmarkArm, results: ArmTaskResult[]): ArmSummary {
  const hitRate = results.map((result) => (result.hit ? 1 : 0));
  const mrr = results.map((result) => result.reciprocalRank);
  const precisionAtK = results.map((result) => result.precisionAtK);
  const wrongTop1Rate = results.map((result) => (result.wrongTop1 ? 1 : 0));
  const tokenCost = results.map((result) => result.tokens.total);
  const latencyMs = results.map((result) => result.latencyMs);
  const executionSuccessRate = results.map((result) => (result.executionSuccess ? 1 : 0));

  return {
    arm,
    taskCount: results.length,
    hitRate: meanStdev(hitRate),
    mrr: meanStdev(mrr),
    precisionAtK: meanStdev(precisionAtK),
    wrongTop1Rate: meanStdev(wrongTop1Rate),
    tokenCost: meanStdev(tokenCost),
    latencyMs: meanStdev(latencyMs),
    executionSuccessRate: meanStdev(executionSuccessRate)
  };
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
