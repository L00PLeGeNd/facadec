import { describe, expect, it } from "vitest";

import { handleRuntimeRequest } from "../src/runtime/server.js";
import { ToolcRuntime } from "../src/runtime/runtime.js";
import type { CatalogTool } from "../src/types.js";

const catalog: CatalogTool[] = [
  {
    id: "filesystem.read_file",
    serverId: "filesystem",
    name: "read_file",
    description: "Read a file from the workspace by path.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"]
    },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.list_dir",
    serverId: "filesystem",
    name: "list_dir",
    description: "List files and folders inside a directory.",
    inputSchema: { type: "object", properties: { path: { type: "string" } } },
    sourceTransport: "stdio"
  },
  {
    id: "github.search_issues",
    serverId: "github",
    name: "search_issues",
    description: "Search GitHub issues with keywords and filters.",
    inputSchema: { type: "object", properties: { query: { type: "string" } } },
    sourceTransport: "http"
  },
  {
    id: "calendar.find_free_slot",
    serverId: "calendar",
    name: "find_free_slot",
    description: "Find the next free meeting slot for attendees.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  }
];

describe("ToolcRuntime", () => {
  it("exposes only the three meta-tools", () => {
    const runtime = new ToolcRuntime(catalog);
    expect(runtime.listTools().map((tool) => tool.name)).toEqual([
      "search_tools",
      "describe_tool",
      "call_tool"
    ]);
  });

  it("searches, describes, and calls through the compiled surface", async () => {
    const runtime = new ToolcRuntime(catalog);

    const search = runtime.search("Find and read the repository README file.");
    expect(search.matches[0]?.id).toBe("filesystem.read_file");
    expect(search.matches.map((match) => match.id)).not.toContain("calendar.find_free_slot");

    const described = runtime.describe("filesystem.read_file#compiled");
    expect(described.kind).toBe("compiled");
    if (described.kind === "compiled") {
      expect(described.underlying[0]?.id).toBe("filesystem.read_file");
      expect(described.tool.inputSchema).toMatchObject({
        properties: { path: { type: "string" } }
      });
    }

    const called = await runtime.call("filesystem.read_file#compiled", { path: "README.md" });
    expect(called.resolvedToolId).toBe("filesystem.read_file");
    expect(called.mode).toBe("mock");
    expect(called.provenance.serverId).toBe("filesystem");
    expect(called.result.mock).toBe(true);
    if (called.result.mock) {
      expect(called.result.echo).toEqual({ path: "README.md" });
    }
  });

  it("handles MCP-shaped tools/list and tools/call requests", async () => {
    const runtime = new ToolcRuntime(catalog);

    const listed = await handleRuntimeRequest(runtime, { method: "tools/list" });
    expect(listed.ok).toBe(true);
    expect(listed.result).toMatchObject({
      tools: [{ name: "search_tools" }, { name: "describe_tool" }, { name: "call_tool" }]
    });

    const searched = await handleRuntimeRequest(runtime, {
      method: "tools/call",
      params: {
        name: "search_tools",
        arguments: { query: "search github issues for MCP bugs", limit: 2 }
      }
    });
    expect(searched.ok).toBe(true);
    expect(searched.result).toMatchObject({
      matches: [{ id: "github.search_issues" }]
    });

    const called = await handleRuntimeRequest(runtime, {
      method: "tools/call",
      params: {
        name: "call_tool",
        arguments: {
          id: "github.search_issues",
          arguments: { query: "MCP context" }
        }
      }
    });
    expect(called.ok).toBe(true);
    expect(called.result).toMatchObject({
      resolvedToolId: "github.search_issues",
      mode: "mock",
      result: { mock: true, echo: { query: "MCP context" } }
    });
  });
});
