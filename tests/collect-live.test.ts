import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { describe, expect, it } from "vitest";

import { collectLiveServerTools, collectToolsFromListResult } from "../src/catalog/collectFromMcp.js";
import { collectTools } from "../src/catalog/collectTools.js";
import type { ServerConfig } from "../src/types.js";

function createFixtureUpstreamServer(): McpServer {
  const server = new McpServer({ name: "fixture-upstream", version: "0.0.1" });

  server.tool(
    "echo_message",
    "Echo a message back to the caller.",
    { message: z.string() },
    async ({ message }) => ({
      content: [{ type: "text", text: message }]
    })
  );

  server.tool(
    "add_numbers",
    "Add two numbers and return the sum.",
    { a: z.number(), b: z.number() },
    async ({ a, b }) => ({
      content: [{ type: "text", text: String(a + b) }]
    })
  );

  return server;
}

const echoServerConfig: ServerConfig = {
  id: "echo",
  transport: "stdio",
  description: "Fixture upstream",
  command: "npx",
  args: ["tsx", "examples/upstream/echo-mcp.ts"]
};

describe("live MCP collection", () => {
  it("normalizes tools listed by a connected MCP server", async () => {
    const upstream = createFixtureUpstreamServer();
    const client = new Client({ name: "collector-test", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([client.connect(clientTransport), upstream.connect(serverTransport)]);

    try {
      const listed = await client.listTools();
      const catalog = await collectToolsFromListResult(echoServerConfig, listed.tools);

      expect(catalog.map((tool) => tool.id).sort()).toEqual(["echo.add_numbers", "echo.echo_message"]);
      expect(catalog[0]?.sourceTransport).toBe("stdio");
      expect(catalog.find((tool) => tool.name === "echo_message")?.description).toContain("Echo");
    } finally {
      await client.close();
      await upstream.close();
    }
  });

  it("uses an injected live collector when preferLive is set", async () => {
    const config = {
      servers: [
        {
          ...echoServerConfig,
          mockTools: [
            {
              name: "ignored_mock",
              description: "Should be ignored when preferLive is on.",
              inputSchema: { type: "object" }
            }
          ]
        }
      ]
    };

    const tools = await collectTools(config, {
      preferLive: true,
      collectFromServer: async (server) =>
        collectToolsFromListResult(server, [
          {
            name: "live_only",
            description: "Collected from live upstream.",
            inputSchema: { type: "object", properties: {} }
          }
        ])
    });

    expect(tools).toHaveLength(1);
    expect(tools[0]?.id).toBe("echo.live_only");
  });

  it("collects tools from the stdio echo upstream server", async () => {
    const tools = await collectLiveServerTools(echoServerConfig);

    expect(tools.map((tool) => tool.id).sort()).toEqual(["echo.add_numbers", "echo.echo_message"]);
    expect(tools.every((tool) => tool.serverId === "echo")).toBe(true);
  }, 30_000);
});
