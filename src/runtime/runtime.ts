import { compileCatalog } from "../compile/compileCatalog.js";
import { callTool, type CallToolResult } from "./callTool.js";
import { describeTool, type DescribeToolResult } from "./describeTool.js";
import { searchTools, type SearchToolsResult } from "./searchTools.js";
import type { UpstreamClientPool } from "./upstreamPool.js";

import type { CatalogTool, CompiledSurface, FacadeTool } from "../types.js";

export interface ToolcRuntimeOptions {
  seedQuery?: string;
  upstream?: UpstreamClientPool;
}

export class ToolcRuntime {
  private surface: CompiledSurface;
  private readonly upstream?: UpstreamClientPool;

  constructor(private readonly catalog: CatalogTool[], options: ToolcRuntimeOptions | string = {}) {
    const normalized = typeof options === "string" ? { seedQuery: options } : options;
    this.upstream = normalized.upstream;
    this.surface = compileCatalog(normalized.seedQuery ?? "available tools", catalog, 5);
  }

  listTools(): FacadeTool[] {
    return this.surface.facadeTools;
  }

  getSurface(): CompiledSurface {
    return this.surface;
  }

  search(query: string, limit = 5): SearchToolsResult {
    const result = searchTools(this.catalog, query, limit);
    this.surface = result.surface;
    return result;
  }

  describe(id: string): DescribeToolResult {
    return describeTool(id, this.catalog, this.surface);
  }

  async call(id: string, args: Record<string, unknown> = {}): Promise<CallToolResult> {
    return callTool(id, args, this.catalog, this.surface, this.upstream);
  }

  async close(): Promise<void> {
    await this.upstream?.close();
  }
}
