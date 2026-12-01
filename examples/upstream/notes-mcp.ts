import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const notes = new Map<string, string>([
  ["welcome", "Welcome to the facadec notes upstream."],
  ["checklist", "Install facadec, wire Cursor, run compare benchmark."]
]);

const server = new McpServer({
  name: "facadec-notes-upstream",
  version: "0.2.0"
});

server.tool(
  "list_notes",
  "List note ids available in the notes store.",
  {},
  async () => ({
    content: [{ type: "text", text: JSON.stringify([...notes.keys()]) }]
  })
);

server.tool(
  "read_note",
  "Read one note by id.",
  {
    id: z.string().describe("Note id")
  },
  async ({ id }) => {
    const body = notes.get(id);
    if (!body) {
      return {
        isError: true,
        content: [{ type: "text", text: `Unknown note: ${id}` }]
      };
    }
    return { content: [{ type: "text", text: body }] };
  }
);

server.tool(
  "create_note",
  "Create or overwrite a note.",
  {
    id: z.string(),
    body: z.string()
  },
  async ({ id, body }) => {
    notes.set(id, body);
    return { content: [{ type: "text", text: `saved:${id}` }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("facadec notes upstream MCP server listening on stdio");
