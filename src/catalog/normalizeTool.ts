import type { CatalogTool, RawToolSchema, ServerConfig } from "../types.js";

export function normalizeTool(server: ServerConfig, tool: RawToolSchema): CatalogTool {
  return {
    id: `${server.id}.${tool.name}`,
    serverId: server.id,
    name: tool.name,
    description: tool.description.trim(),
    inputSchema: tool.inputSchema,
    sourceTransport: server.transport
  };
}
