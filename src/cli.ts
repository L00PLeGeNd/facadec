import { createInterface } from "node:readline/promises";

import { runBenchmark } from "./benchmark/runBenchmark.js";
import { loadTaskSuite } from "./benchmark/taskSuite.js";
import { collectTools } from "./catalog/collectTools.js";
import { compileCatalog } from "./compile/compileCatalog.js";
import { selectTools } from "./compile/passes/select.js";
import { loadConfig } from "./config/loadConfig.js";
import { renderBenchmarkReport } from "./report/renderReport.js";
import { startToolcMcpStdio } from "./runtime/mcpServer.js";
import { ToolcRuntime } from "./runtime/runtime.js";
import { handleRuntimeRequest, type RuntimeRequest } from "./runtime/server.js";
import { UpstreamClientPool } from "./runtime/upstreamPool.js";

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
        tool?: { inputSchema?: { properties?: Record<string, { type?: string }>; required?: string[] } };
        underlying?: Array<{ inputSchema?: { properties?: Record<string, { type?: string }>; required?: string[] } }>;
      }
    | undefined;

  const schema =
    result?.kind === "compiled"
      ? result.tool?.inputSchema
      : result?.kind === "raw"
        ? (result as { tool?: { inputSchema?: { properties?: Record<string, { type?: string }>; required?: string[] } } })
            .tool?.inputSchema
        : undefined;

  const required = schema?.required ?? [];
  const properties = schema?.properties ?? {};
  const args: Record<string, unknown> = {};

  for (const key of required) {
    const type = properties[key]?.type;
    if (type === "number" || type === "integer") {
      args[key] = key === "b" ? 3 : 2;
    } else if (type === "boolean") {
      args[key] = true;
    } else {
      args[key] = key === "message" ? `demo: ${query}` : query;
    }
  }

  if (Object.keys(args).length === 0) {
    args.query = query;
  }

  return args;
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

Notes:
  serve defaults to MCP stdio (for Cursor / MCP hosts)
  --demo runs a one-shot search/describe/call walkthrough
  --jsonl starts a newline-delimited JSON request loop
  --live collects tools from real MCP servers instead of mockTools
`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
