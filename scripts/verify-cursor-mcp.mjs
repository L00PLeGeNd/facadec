import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const transport = new StdioClientTransport({
  command: "npx",
  args: [
    "tsx",
    resolve(root, "src/cli.ts"),
    "serve",
    "--config",
    resolve(root, "examples/config.example.json")
  ],
  stderr: "pipe"
});

const client = new Client({ name: "facadec-cursor-verify", version: "0.1.0" });

try {
  await client.connect(transport);

  const listed = await client.listTools();
  const names = listed.tools.map((tool) => tool.name).sort();
  console.log("tools/list:", names.join(", "));
  if (names.join(",") !== "call_tool,describe_tool,search_tools") {
    throw new Error(`Unexpected tools: ${names.join(", ")}`);
  }

  const searched = await client.callTool({
    name: "search_tools",
    arguments: {
      query: "Find and read the repository README file.",
      limit: 3
    }
  });
  const searchText = searched.content?.[0]?.text ?? "";
  if (!searchText.includes("filesystem.read_file")) {
    throw new Error("search_tools did not return filesystem.read_file");
  }
  console.log("search_tools: hit filesystem.read_file");

  let compiledId = "filesystem.read_file";
  let surfaceId;
  try {
    const parsed = JSON.parse(searchText);
    compiledId = parsed.matches?.[0]?.compiledId ?? compiledId;
    surfaceId = parsed.surfaceId ?? parsed.matches?.[0]?.surfaceId;
  } catch {
    // keep fallbacks when the payload is not JSON
  }

  const described = await client.callTool({
    name: "describe_tool",
    arguments: surfaceId
      ? { id: compiledId, surfaceId }
      : { id: "filesystem.read_file#compiled" }
  });
  const describeText = described.content?.[0]?.text ?? "";
  if (!describeText.includes("inputSchema")) {
    throw new Error("describe_tool missing inputSchema");
  }
  console.log("describe_tool: schema ok");

  const called = await client.callTool({
    name: "call_tool",
    arguments: {
      id: compiledId,
      ...(surfaceId ? { surfaceId } : {}),
      arguments: { path: "README.md" }
    }
  });
  const callText = called.content?.[0]?.text ?? "";
  if (!callText.includes('"mode": "mock"') && !callText.includes('"mock": true')) {
    throw new Error("call_tool did not return mock dispatch result");
  }
  console.log("call_tool: mock dispatch ok");
  console.log("Cursor-equivalent MCP handshake: PASS");
} finally {
  await client.close().catch(() => undefined);
}
