import { findCompiledTool } from "./resolveCompiled.js";
import { dispatchMockCall, type MockCallResult } from "./dispatchMockCall.js";
import { assertCallAllowed, type PermissionPolicy } from "./permissions.js";
import { withTimeoutRetry, type RetryTimeoutOptions } from "./retry.js";
import { validateToolArguments } from "./validateArgs.js";
import type { LiveUpstreamCallResult, UpstreamClientPool } from "./upstreamPool.js";

import type { CatalogTool, CompiledSurface } from "../types.js";

export type DispatchResult = MockCallResult | LiveUpstreamCallResult;

export interface CallToolOptions {
  upstream?: UpstreamClientPool;
  permissions?: PermissionPolicy;
  retry?: RetryTimeoutOptions;
}

export interface CallToolResult {
  requestedId: string;
  resolvedToolId: string;
  mode: "live" | "mock";
  provenance: {
    serverId: string;
    name: string;
    compiledId?: string;
    stableId?: string;
    surfaceId?: string;
    selectedForQuery?: string;
  };
  result: DispatchResult;
}

export async function callTool(
  id: string,
  args: Record<string, unknown>,
  catalog: CatalogTool[],
  surface: CompiledSurface,
  options: CallToolOptions | UpstreamClientPool = {}
): Promise<CallToolResult> {
  const normalized: CallToolOptions =
    options && "callTool" in options && typeof options.callTool === "function"
      ? { upstream: options as UpstreamClientPool }
      : (options as CallToolOptions);

  const resolved = resolveUnderlyingTool(id, catalog, surface);
  assertCallAllowed(resolved.tool, normalized.permissions);
  validateToolArguments(resolved.tool.id, resolved.tool.inputSchema, args);

  const result = await withTimeoutRetry(
    `call ${resolved.tool.id}`,
    () => dispatchCall(resolved.tool, args, normalized.upstream),
    normalized.retry
  );

  return {
    requestedId: id,
    resolvedToolId: resolved.tool.id,
    mode: result.mock ? "mock" : "live",
    provenance: {
      serverId: resolved.tool.serverId,
      name: resolved.tool.name,
      compiledId: resolved.compiledId,
      stableId: resolved.stableId,
      surfaceId: surface.surfaceId,
      selectedForQuery: resolved.selectedForQuery
    },
    result
  };
}

async function dispatchCall(
  tool: CatalogTool,
  args: Record<string, unknown>,
  upstream?: UpstreamClientPool
): Promise<DispatchResult> {
  if (upstream?.has(tool.serverId)) {
    return upstream.callTool(tool.serverId, tool.name, args);
  }

  return dispatchMockCall(tool, args);
}

function resolveUnderlyingTool(
  id: string,
  catalog: CatalogTool[],
  surface: CompiledSurface
): {
  tool: CatalogTool;
  compiledId?: string;
  stableId?: string;
  selectedForQuery?: string;
} {
  const compiled = findCompiledTool(surface, id);

  if (compiled) {
    const underlyingId = compiled.underlyingToolIds[0];
    const tool = catalog.find((item) => item.id === underlyingId);
    if (!tool) {
      throw new Error(`Compiled tool ${compiled.id} points to missing underlying tool`);
    }

    return {
      tool,
      compiledId: compiled.id,
      stableId: compiled.stableId,
      selectedForQuery: compiled.compileMetadata.selectedForQuery
    };
  }

  const raw =
    catalog.find((tool) => tool.id === id) ??
    catalog.find((tool) => tool.name === id) ??
    catalog.find((tool) => `${tool.serverId}.${tool.name}` === id);

  if (!raw) {
    throw new Error(`Unknown tool id: ${id}`);
  }

  return { tool: raw };
}
