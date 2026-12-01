#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";

import { buildDemoArgs } from "./benchmark/buildDemoArgs.js";
import { renderComparisonReport } from "./benchmark/renderComparison.js";
import { runComparisonBenchmark } from "./benchmark/runComparison.js";
import { runBenchmark } from "./benchmark/runBenchmark.js";
import { loadTaskSuite } from "./benchmark/taskSuite.js";
import { TOKENIZER_NAME } from "./benchmark/tokenizer.js";
import { collectTools } from "./catalog/collectTools.js";
import { compileCatalog } from "./compile/compileCatalog.js";
import { selectTools } from "./compile/passes/select.js";
import { loadConfig } from "./config/loadConfig.js";
import { renderBenchmarkReport } from "./report/renderReport.js";
import { evaluateRetrieval } from "./retrieve/metrics.js";
import { type SelectStrategy } from "./retrieve/selectTools.js";
import {
  buildSyntheticCatalog,
  syntheticRetrievalTasks
} from "./retrieve/syntheticCatalog.js";
import { startToolcMcpStdio } from "./runtime/mcpServer.js";
import { ToolcRuntime } from "./runtime/runtime.js";
import { handleRuntimeRequest, type RuntimeRequest } from "./runtime/server.js";
import { UpstreamClientPool } from "./runtime/upstreamPool.js";

import type { BenchmarkTask, CatalogTool } from "./types.js";

type CommandHandler = (args: string[]) => Promise<void>;

const commands: Record<string, CommandHandler> = {
  async help() {
    printHelp();
  },
  async collect(args) {
    const configPath = requireArg(args, "--config");
    const preferLive = args.includes("--live");
    const config = await loadConfig(configPath);
    const catalog = await collectTools(config, { preferLive });
    console.log(
      JSON.stringify(
        { config: configPath, preferLive, toolCount: catalog.length, tools: catalog },
        null,
        2
      )
    );
  },
  async compile(args) {
    const configPath = requireArg(args, "--config");
    const query = requireArg(args, "--query");
    const limit = parseOptionalNumber(args, "--limit") ?? 5;
    const preferLive = args.includes("--live");
    const config = await loadConfig(configPath);
    const catalog = await collectTools(config, { preferLive });
    const selection = selectTools(query, catalog, limit);
    const compiled = compileCatalog(query, catalog, limit);
    console.log(JSON.stringify({ config: configPath, query, limit, preferLive, selection, compiled }, null, 2));
  },
  async serve(args) {
    const configPath = requireArg(args, "--config");
    const seedQuery = readOptionalArg(args, "--query") ?? "available tools";
    const demoQuery = readOptionalArg(args, "--demo");
    const useJsonl = args.includes("--jsonl");
    const preferLive = args.includes("--live");
    const config = await loadConfig(configPath);
    const catalog = await collectTools(config, { preferLive });
    const upstream = new UpstreamClientPool(config.servers, preferLive);
    const runtime = new ToolcRuntime(catalog, { seedQuery, upstream });

    try {
      if (demoQuery) {
        await runServeDemo(runtime, demoQuery);
        return;
      }

      if (useJsonl) {
        await runJsonlServe(runtime, configPath, catalog.length);
        return;
      }

      await startToolcMcpStdio(runtime);
    } finally {
      if (demoQuery || useJsonl) {
        await runtime.close();
      }
    }
  },
  async benchmark(args) {
    const configPath = requireArg(args, "--config");
    const tasksPath = requireArg(args, "--tasks");
    const limit = parseOptionalNumber(args, "--limit") ?? 5;
    const preferLive = args.includes("--live");
    const config = await loadConfig(configPath);
    const catalog = await collectTools(config, { preferLive });
    const tasks = await loadTaskSuite(tasksPath);
    const report = runBenchmark(catalog, tasks, limit);
    console.log(renderBenchmarkReport(report));
    console.log(`\nTokenizer: ${TOKENIZER_NAME}`);
  },
  async compare(args) {
    const limit = parseOptionalNumber(args, "--limit") ?? 5;
    const runs = parseOptionalNumber(args, "--runs") ?? 3;
    const outPath = readOptionalArg(args, "--out");
    const asJson = args.includes("--json");
    const { catalog, tasks, source } = await resolveCompareInputs(args);
    const report = runComparisonBenchmark(catalog, tasks, { k: limit, runs });
    const markdown = renderComparisonReport(report);

    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(markdown);
      console.log(`\nSource: ${source}`);
    }

    if (outPath) {
      await mkdir(dirname(outPath), { recursive: true });
      const payload = asJson ? JSON.stringify(report, null, 2) : markdown;
      await writeFile(outPath, `${payload}\n`, "utf8");
      console.error(`Wrote ${outPath}`);
    }
  },
  async "retrieve-eval"(args) {
    const toolCount = parseOptionalNumber(args, "--tools") ?? 220;
    const limit = parseOptionalNumber(args, "--limit") ?? 5;
    const catalog = buildSyntheticCatalog(toolCount);
    const tasks = syntheticRetrievalTasks();
    const strategies: SelectStrategy[] = ["rules", "bm25", "hybrid"];

    console.log(`catalog=${catalog.length} tasks=${tasks.length} k=${limit}`);
    for (const strategy of strategies) {
      const report = evaluateRetrieval(
        strategy,
        tasks,
        (query, k) => selectTools(query, catalog, k, { strategy }).map((tool) => tool.id),
        limit
      );
      const summary = report.summary;
      console.log(
        [
          strategy.padEnd(7),
          `hit=${(summary.hitRate * 100).toFixed(1)}%`,
          `mrr=${summary.mrr.toFixed(3)}`,
          `p@${limit}=${summary.meanPrecisionAtK.toFixed(3)}`,
          `wrongTop1=${(summary.wrongTop1Rate * 100).toFixed(1)}%`
        ].join("  ")
      );
    }
  }
};

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  const handler = commands[command];

  if (!handler) {
    console.error(`Unknown command: ${command}`);
    printHelp();
    process.exitCode = 1;
    return;
  }

  await handler(args);
}

function requireArg(args: string[], flag: string): string {
  const index = args.indexOf(flag);

  if (index === -1 || index === args.length - 1) {
    throw new Error(`Missing required argument: ${flag}`);
  }

  return args[index + 1]!;
}

function readOptionalArg(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  if (index === args.length - 1) {
    throw new Error(`Missing value for argument: ${flag}`);
  }

  return args[index + 1]!;
}

async function runJsonlServe(
  runtime: ToolcRuntime,
  configPath: string,
  rawToolCount: number
): Promise<void> {
  console.log(
    JSON.stringify(
      {
        status: "ready",
        config: configPath,
        rawToolCount,
        tools: runtime.listTools().map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema
        })),
        protocol: "jsonl",
        methods: ["tools/list", "tools/call"]
      },
      null,
      2
    )
  );

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) {
        continue;
      }

      if (trimmed === "exit" || trimmed === "quit") {
        break;
      }

      let request: RuntimeRequest;
      try {
        request = JSON.parse(trimmed) as RuntimeRequest;
      } catch {
        console.log(JSON.stringify({ ok: false, error: "Invalid JSON request" }));
        continue;
      }

      console.log(JSON.stringify(await handleRuntimeRequest(runtime, request)));
    }
  } finally {
    rl.close();
  }
}

async function runServeDemo(runtime: ToolcRuntime, query: string): Promise<void> {
  const listed = await handleRuntimeRequest(runtime, { method: "tools/list" });
  const searched = await handleRuntimeRequest(runtime, {
    method: "tools/call",
    params: {
      name: "search_tools",
      arguments: { query, limit: 3 }
    }
  });

  const topMatch = (
    searched.result as { matches?: Array<{ id: string; compiledId: string }> } | undefined
  )?.matches?.[0];

  const described = topMatch
    ? await handleRuntimeRequest(runtime, {
        method: "tools/call",
        params: {
          name: "describe_tool",
          arguments: { id: topMatch.compiledId }
        }
      })
    : { ok: false, error: "No search matches" };

  const demoArgs = buildDemoArguments(described, query);

  const called = topMatch
    ? await handleRuntimeRequest(runtime, {
        method: "tools/call",
        params: {
          name: "call_tool",
          arguments: {
            id: topMatch.id,
            arguments: demoArgs
          }
        }
      })
    : { ok: false, error: "No search matches" };

  console.log(
    JSON.stringify(
      {
        demo: true,
        query,
        steps: {
          "tools/list": listed,
          search_tools: searched,
          describe_tool: described,
          call_tool: called
        }
      },
      null,
      2
    )
  );
}

function buildDemoArguments(described: { ok?: boolean; result?: unknown }, query: string): Record<string, unknown> {
  const result = described.result as
    | {
        kind?: string;
        tool?: {
          id?: string;
          name?: string;
          inputSchema?: Record<string, unknown>;
        };
        underlying?: Array<{
          id?: string;
          serverId?: string;
          name?: string;
          inputSchema?: Record<string, unknown>;
          sourceTransport?: "stdio" | "http" | "sse";
        }>;
      }
    | undefined;

  const underlying = result?.underlying?.[0];
  const schema =
    result?.kind === "compiled"
      ? result.tool?.inputSchema
      : result?.kind === "raw"
        ? (result as { tool?: { inputSchema?: Record<string, unknown> } }).tool?.inputSchema
        : undefined;

  return buildDemoArgs(
    {
      id: underlying?.id ?? result?.tool?.id ?? "demo.tool",
      serverId: underlying?.serverId ?? "demo",
      name: underlying?.name ?? result?.tool?.name ?? "demo",
      description: "demo",
      inputSchema: schema ?? { type: "object" },
      sourceTransport: underlying?.sourceTransport ?? "stdio"
    },
    query
  );
}

function parseOptionalNumber(args: string[], flag: string): number | undefined {
  const index = args.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  if (index === args.length - 1) {
    throw new Error(`Missing value for argument: ${flag}`);
  }

  const value = Number(args[index + 1]);

  if (Number.isNaN(value) || value <= 0) {
    throw new Error(`Invalid numeric value for argument: ${flag}`);
  }

  return value;
}

function printHelp() {
  console.log(`facadec

Usage:
  facadec collect --config <path> [--live]
  facadec compile --config <path> --query <text> [--limit <n>] [--live]
  facadec serve --config <path> [--query <seed>] [--demo <query>] [--jsonl] [--live]
  facadec benchmark --config <path> --tasks <path> [--limit <n>] [--live]
  facadec compare (--config <path> --tasks <path> | --synthetic [n]) [--limit <k>] [--runs <n>] [--out <path>] [--json]
  facadec retrieve-eval [--tools <n>] [--limit <k>]

Notes:
  serve defaults to MCP stdio (for Cursor / MCP hosts)
  --demo runs a one-shot search/describe/call walkthrough
  --jsonl starts a newline-delimited JSON request loop
  --live collects tools from real MCP servers instead of mockTools
  retrieve-eval compares rules / bm25 / hybrid on a synthetic catalog
  compare runs raw / lazy / facadec_rules / facadec_hybrid with full-path token costs
`);
}

async function resolveCompareInputs(args: string[]): Promise<{
  catalog: CatalogTool[];
  tasks: BenchmarkTask[];
  source: string;
}> {
  const syntheticIndex = args.indexOf("--synthetic");
  if (syntheticIndex !== -1) {
    const maybeCount = args[syntheticIndex + 1];
    const toolCount =
      maybeCount && !maybeCount.startsWith("--") ? Number(maybeCount) : 220;
    if (Number.isNaN(toolCount) || toolCount <= 0) {
      throw new Error("Invalid --synthetic tool count");
    }
    const catalog = buildSyntheticCatalog(toolCount);
    const tasks: BenchmarkTask[] = syntheticRetrievalTasks().map((task) => ({
      id: task.id,
      query: task.query,
      expectedToolNames: task.relevantToolIds
    }));
    return {
      catalog,
      tasks,
      source: `synthetic catalog (${catalog.length} tools)`
    };
  }

  const configPath = requireArg(args, "--config");
  const tasksPath = requireArg(args, "--tasks");
  const preferLive = args.includes("--live");
  const config = await loadConfig(configPath);
  const catalog = await collectTools(config, { preferLive });
  const tasks = await loadTaskSuite(tasksPath);
  return {
    catalog,
    tasks,
    source: `${configPath} + ${tasksPath}`
  };
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
