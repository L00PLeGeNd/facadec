import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { invokeMetaTool } from "./server.js";
import type { ToolcRuntime } from "./runtime.js";

export function createToolcMcpServer(runtime: ToolcRuntime): McpServer {
  const server = new McpServer({
    name: "facadec",
    version: "0.1.0"
  });

  server.tool(
    "search_tools",
    "Search the compiled tool catalog and return the most relevant tools for a task.",
    {
      query: z.string().describe("Natural-language description of the task"),
      limit: z.number().int().min(1).max(20).optional().describe("Max tools to return")
    },
    async ({ query, limit }) =>
      textResult(await invokeMetaTool(runtime, "search_tools", { query, limit }))
  );

  server.tool(
    "describe_tool",
    "Expand one compiled tool, family, or raw tool id into full schema and provenance.",
    {
      id: z.string().describe("Tool id, compiled id, family id, or tool name")
    },
    async ({ id }) => textResult(await invokeMetaTool(runtime, "describe_tool", { id }))
  );

  server.tool(
    "call_tool",
    "Call a selected tool and dispatch to the underlying raw tool implementation.",
    {
      id: z.string().describe("Raw tool id, compiled id, or tool name"),
      arguments: z.record(z.unknown()).optional().describe("Arguments for the underlying tool")
    },
    async ({ id, arguments: callArgs }) =>
      textResult(await invokeMetaTool(runtime, "call_tool", { id, arguments: callArgs ?? {} }))
  );

  return server;
}

export async function startToolcMcpStdio(runtime: ToolcRuntime): Promise<McpServer> {
  const server = createToolcMcpServer(runtime);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("facadec MCP server listening on stdio");
  return server;
}

function textResult(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(value, null, 2)
      }
    ]
  };
}
