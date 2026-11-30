import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "facadec-echo-upstream",
  version: "0.1.0"
});

server.tool(
  "echo_message",
  "Echo a message back to the caller.",
  {
    message: z.string().describe("Message to echo")
  },
  async ({ message }) => ({
    content: [{ type: "text", text: message }]
  })
);

server.tool(
  "add_numbers",
  "Add two numbers and return the sum.",
  {
    a: z.number(),
    b: z.number()
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: String(a + b) }]
  })
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("facadec echo upstream MCP server listening on stdio");
