import { ToolcRuntime } from "./runtime.js";

export interface RuntimeRequest {
  method: "tools/list" | "tools/call";
  params?: {
    name?: string;
    arguments?: Record<string, unknown>;
  };
}

export interface RuntimeResponse {
  ok: boolean;
  result?: unknown;
  error?: string;
}

export async function handleRuntimeRequest(
  runtime: ToolcRuntime,
  request: RuntimeRequest
): Promise<RuntimeResponse> {
  try {
    if (request.method === "tools/list") {
      return {
        ok: true,
        result: {
          tools: runtime.listTools().map((tool) => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema
          }))
        }
      };
    }

    if (request.method === "tools/call") {
      const name = request.params?.name;
      const args = request.params?.arguments ?? {};

      if (!name) {
        return { ok: false, error: "tools/call requires params.name" };
      }

      return { ok: true, result: await invokeMetaTool(runtime, name, args) };
    }

    return { ok: false, error: `Unsupported method: ${(request as RuntimeRequest).method}` };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function invokeMetaTool(
  runtime: ToolcRuntime,
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case "search_tools": {
      const query = requireString(args, "query");
      const limit = typeof args.limit === "number" ? args.limit : 5;
      const result = runtime.search(query, limit);
      return {
        query: result.query,
        surfaceId: result.surface.surfaceId,
        matchCount: result.matches.length,
        matches: result.matches,
        selectedToolCount: result.surface.selectedToolCount,
        familyCount: result.surface.families.length
      };
    }
    case "describe_tool": {
      const id = requireString(args, "id");
      const surfaceId = optionalString(args, "surfaceId");
      return runtime.describe(id, surfaceId);
    }
    case "call_tool": {
      const id = requireString(args, "id");
      const surfaceId = optionalString(args, "surfaceId");
      const callArgs =
        args.arguments && typeof args.arguments === "object" && !Array.isArray(args.arguments)
          ? (args.arguments as Record<string, unknown>)
          : {};
      return runtime.call(id, callArgs, surfaceId);
    }
    default:
      throw new Error(`Unknown meta-tool: ${name}`);
  }
}

function requireString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing string argument: ${key}`);
  }
  return value;
}

function optionalString(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Invalid string argument: ${key}`);
  }
  return value;
}
