import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import { createClientTransport } from "./createClientTransport.js";
import { normalizeTool } from "./normalizeTool.js";

import type { CatalogTool, RawToolSchema, ServerConfig } from "../types.js";

export async function collectLiveServerTools(server: ServerConfig): Promise<CatalogTool[]> {
  const client = new Client({ name: "facadec-collector", version: "0.1.0" });
  const transport = createClientTransport(server);

  try {
    await client.connect(transport);
    const listed = await client.listTools();
    return listed.tools.map((tool) =>
      normalizeTool(server, toRawToolSchema(tool.name, tool.description, tool.inputSchema))
    );
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function collectToolsFromListResult(
  server: ServerConfig,
  tools: Array<{ name: string; description?: string; inputSchema?: unknown }>
): Promise<CatalogTool[]> {
  return tools.map((tool) =>
    normalizeTool(server, toRawToolSchema(tool.name, tool.description, tool.inputSchema))
  );
}

function toRawToolSchema(
  name: string,
  description: string | undefined,
  inputSchema: unknown
): RawToolSchema {
  return {
    name,
    description: description?.trim() || name,
    inputSchema:
      inputSchema && typeof inputSchema === "object" && !Array.isArray(inputSchema)
        ? (inputSchema as Record<string, unknown>)
        : { type: "object", properties: {} }
  };
}
