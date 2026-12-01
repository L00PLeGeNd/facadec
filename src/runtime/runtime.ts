import { compileCatalog } from "../compile/compileCatalog.js";
import { callTool, type CallToolResult } from "./callTool.js";
import { describeTool, type DescribeToolResult } from "./describeTool.js";
import type { PermissionPolicy } from "./permissions.js";
import type { RetryTimeoutOptions } from "./retry.js";
import { RuntimeSession, type RuntimeSessionOptions } from "./session.js";
import { searchTools, type SearchToolsResult } from "./searchTools.js";
import type { UpstreamClientPool } from "./upstreamPool.js";

import type { CatalogTool, CompiledSurface, FacadeTool } from "../types.js";

export interface ToolcRuntimeOptions {
  seedQuery?: string;
  upstream?: UpstreamClientPool;
  permissions?: PermissionPolicy;
  retry?: RetryTimeoutOptions;
  session?: RuntimeSessionOptions;
}

export class ToolcRuntime {
  private readonly session: RuntimeSession;
  private readonly upstream?: UpstreamClientPool;
  private readonly permissions?: PermissionPolicy;
  private readonly retry?: RetryTimeoutOptions;

  constructor(private readonly catalog: CatalogTool[], options: ToolcRuntimeOptions | string = {}) {
    const normalized = typeof options === "string" ? { seedQuery: options } : options;
    this.upstream = normalized.upstream;
    this.permissions = normalized.permissions;
    this.retry = normalized.retry;
    this.session = new RuntimeSession(normalized.session);
    this.session.remember(compileCatalog(normalized.seedQuery ?? "available tools", catalog, 5));
  }

  listTools(): FacadeTool[] {
    return this.session.latest().facadeTools;
  }

  getSurface(surfaceId?: string): CompiledSurface {
    return surfaceId ? this.session.get(surfaceId) : this.session.latest();
  }

  getSessionSize(): number {
    return this.session.size();
  }

  search(query: string, limit = 5): SearchToolsResult {
    const result = searchTools(this.catalog, query, limit);
    this.session.remember(result.surface);
    return result;
  }

  describe(id: string, surfaceId?: string): DescribeToolResult {
    return describeTool(id, this.catalog, this.session.resolve(id, surfaceId));
  }

  async call(
    id: string,
    args: Record<string, unknown> = {},
    surfaceId?: string
  ): Promise<CallToolResult> {
    return callTool(id, args, this.catalog, this.session.resolve(id, surfaceId), {
      upstream: this.upstream,
      permissions: this.permissions,
      retry: this.retry
    });
  }

  async close(): Promise<void> {
    this.session.clear();
    await this.upstream?.close();
  }
}
