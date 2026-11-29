import type { CatalogTool } from "../types.js";

export interface MockCallResult {
  ok: true;
  mock: true;
  toolId: string;
  serverId: string;
  name: string;
  arguments: Record<string, unknown>;
  message: string;
  echo: Record<string, unknown>;
}

export function dispatchMockCall(
  tool: CatalogTool,
  args: Record<string, unknown>
): MockCallResult {
  return {
    ok: true,
    mock: true,
    toolId: tool.id,
    serverId: tool.serverId,
    name: tool.name,
    arguments: args,
    message: `Mock executed ${tool.id}`,
    echo: args
  };
}
