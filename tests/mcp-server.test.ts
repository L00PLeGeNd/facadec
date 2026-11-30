import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import { createToolcMcpServer } from "../src/runtime/mcpServer.js";
import { ToolcRuntime } from "../src/runtime/runtime.js";
import { invokeMetaTool } from "../src/runtime/server.js";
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
    id: "github.search_issues",
    serverId: "github",
    name: "search_issues",
    description: "Search GitHub issues with keywords and filters.",
    inputSchema: { type: "object", properties: { query: { type: "string" } } },
    sourceTransport: "http"
  }
];

describe("createToolcMcpServer", () => {
  it("builds an MCP server instance for the compiled runtime", () => {
    const runtime = new ToolcRuntime(catalog);
    const server = createToolcMcpServer(runtime);

    expect(server).toBeTruthy();
    expect(typeof server.connect).toBe("function");
    expect(runtime.listTools().map((tool) => tool.name)).toEqual([
      "search_tools",
      "describe_tool",
      "call_tool"
    ]);
  });

  it("keeps MCP handlers wired to the shared runtime invoke path", async () => {
    const runtime = new ToolcRuntime(catalog);
    createToolcMcpServer(runtime);

    const searched = (await invokeMetaTool(runtime, "search_tools", {
      query: "read the README file",
      limit: 1
    })) as { matches: Array<{ id: string }> };

    expect(searched.matches[0]?.id).toBe("filesystem.read_file");

    const called = (await invokeMetaTool(runtime, "call_tool", {
      id: "filesystem.read_file",
      arguments: { path: "README.md" }
    })) as { resolvedToolId: string; result: { mock: boolean } };

    expect(called.resolvedToolId).toBe("filesystem.read_file");
    expect(called.result.mock).toBe(true);
  });

  it("answers tools/list and tools/call over an in-memory MCP transport", async () => {
    const runtime = new ToolcRuntime(catalog);
    const server = createToolcMcpServer(runtime);
    const client = new Client({ name: "facadec-test", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);

    try {
      const listed = await client.listTools();
      expect(listed.tools.map((tool) => tool.name).sort()).toEqual([
        "call_tool",
        "describe_tool",
        "search_tools"
      ]);

      const searched = await client.callTool({
        name: "search_tools",
        arguments: { query: "search github issues", limit: 1 }
      });
      const searchText = (searched.content as Array<{ type: string; text?: string }>)[0]?.text ?? "";
      expect(searchText).toContain("github.search_issues");

      const called = await client.callTool({
        name: "call_tool",
        arguments: {
          id: "github.search_issues",
          arguments: { query: "MCP" }
        }
      });
      const callText = (called.content as Array<{ type: string; text?: string }>)[0]?.text ?? "";
      expect(callText).toContain("\"mock\": true");
      expect(callText).toContain("github.search_issues");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
