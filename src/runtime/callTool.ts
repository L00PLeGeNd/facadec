import { dispatchMockCall, type MockCallResult } from "./dispatchMockCall.js";
import type { LiveUpstreamCallResult, UpstreamClientPool } from "./upstreamPool.js";

import type { CatalogTool, CompiledSurface } from "../types.js";

export type DispatchResult = MockCallResult | LiveUpstreamCallResult;

export interface CallToolResult {
  requestedId: string;
  resolvedToolId: string;
  mode: "live" | "mock";
  provenance: {
    serverId: string;
    name: string;
    compiledId?: string;
    selectedForQuery?: string;
  };
  result: DispatchResult;
}

export async function callTool(
  id: string,
  args: Record<string, unknown>,
  catalog: CatalogTool[],
  surface: CompiledSurface,
  upstream?: UpstreamClientPool
): Promise<CallToolResult> {
  const resolved = resolveUnderlyingTool(id, catalog, surface);
  const result = await dispatchCall(resolved.tool, args, upstream);

  return {
    requestedId: id,
    resolvedToolId: resolved.tool.id,
    mode: result.mock ? "mock" : "live",
    provenance: {
      serverId: resolved.tool.serverId,
      name: resolved.tool.name,
      compiledId: resolved.compiledId,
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
  selectedForQuery?: string;
} {
  const compiled = surface.tools.find(
    (tool) => tool.id === id || tool.name === id || tool.id === `${id}#compiled`
  );

  if (compiled) {
    const underlyingId = compiled.underlyingToolIds[0];
    const tool = catalog.find((item) => item.id === underlyingId);
    if (!tool) {
      throw new Error(`Compiled tool ${compiled.id} points to missing underlying tool`);
    }

    return {
      tool,
      compiledId: compiled.id,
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
