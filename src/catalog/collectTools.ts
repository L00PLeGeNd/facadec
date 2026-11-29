import { collectLiveServerTools } from "./collectFromMcp.js";
import { normalizeTool } from "./normalizeTool.js";

import type { CatalogTool, CompilerConfig, ServerConfig } from "../types.js";

export interface CollectToolsOptions {
  /**
   * Prefer live MCP collection even when mockTools are present.
   * Default keeps mockTools for fast local demos/benchmarks.
   */
  preferLive?: boolean;
  /**
   * Inject a custom collector for tests or alternate transports.
   */
  collectFromServer?: (server: ServerConfig) => Promise<CatalogTool[]>;
}

export async function collectTools(
  config: CompilerConfig,
  options: CollectToolsOptions = {}
): Promise<CatalogTool[]> {
  const catalog: CatalogTool[] = [];

  for (const server of config.servers) {
    const tools = await collectServerTools(server, options);
    catalog.push(...tools);
  }

  return catalog;
}

async function collectServerTools(
  server: ServerConfig,
  options: CollectToolsOptions
): Promise<CatalogTool[]> {
  if (options.collectFromServer) {
    return options.collectFromServer(server);
  }

  const shouldUseMock = Boolean(server.mockTools?.length) && !options.preferLive;
  if (shouldUseMock) {
    return server.mockTools!.map((tool) => normalizeTool(server, tool));
  }

  return collectLiveServerTools(server);
}
