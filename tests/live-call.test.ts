import { describe, expect, it } from "vitest";

import { collectTools } from "../src/catalog/collectTools.js";
import { loadConfig } from "../src/config/loadConfig.js";
import { ToolcRuntime } from "../src/runtime/runtime.js";
import { UpstreamClientPool, shouldAttachUpstream } from "../src/runtime/upstreamPool.js";
import type { ServerConfig } from "../src/types.js";

describe("live call_tool dispatch", () => {
  it("attaches upstream only for live-capable non-mock servers by default", () => {
    const mockHeavy: ServerConfig = {
      id: "filesystem",
      transport: "stdio",
      description: "mock heavy",
      command: "node",
      args: ["./missing.js"],
      mockTools: [{ name: "read_file", description: "Read", inputSchema: { type: "object" } }]
    };
    const liveOnly: ServerConfig = {
      id: "echo",
      transport: "stdio",
      description: "live",
      command: "npx",
      args: ["tsx", "examples/upstream/echo-mcp.ts"]
    };

    expect(shouldAttachUpstream(mockHeavy, false)).toBe(false);
    expect(shouldAttachUpstream(mockHeavy, true)).toBe(true);
    expect(shouldAttachUpstream(liveOnly, false)).toBe(true);
  });

  it("forwards call_tool to the echo upstream MCP server", async () => {
    const config = await loadConfig("examples/config.live.example.json");
    const catalog = await collectTools(config, { preferLive: true });
    const upstream = new UpstreamClientPool(config.servers, true);
    const runtime = new ToolcRuntime(catalog, { upstream });

    try {
      const search = runtime.search("echo a message back to the caller");
      expect(search.matches[0]?.id).toBe("echo.echo_message");

      const called = await runtime.call(
        search.matches[0]!.compiledId,
        { message: "hello from facadec" },
        search.surface.surfaceId
      );

      expect(called.mode).toBe("live");
      expect(called.result.mock).toBe(false);
      expect(called.resolvedToolId).toBe("echo.echo_message");
      if (!called.result.mock) {
        expect(called.result.ok).toBe(true);
        expect(JSON.stringify(called.result.content)).toContain("hello from facadec");
      }
    } finally {
      await runtime.close();
    }
  }, 30_000);

  it("dedupes concurrent upstream connects for the same server", async () => {
    const config = await loadConfig("examples/config.live.example.json");
    const upstream = new UpstreamClientPool(config.servers, true);

    try {
      const [a, b] = await Promise.all([
        upstream.callTool("echo", "echo_message", { message: "one" }),
        upstream.callTool("echo", "echo_message", { message: "two" })
      ]);

      expect(a.ok).toBe(true);
      expect(b.ok).toBe(true);
      expect(JSON.stringify(a.content)).toContain("one");
      expect(JSON.stringify(b.content)).toContain("two");
    } finally {
      await upstream.close();
    }
  }, 30_000);
});
