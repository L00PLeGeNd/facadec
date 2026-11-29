import { describe, expect, it } from "vitest";

import { selectTools } from "../src/compile/passes/select.js";
import type { CatalogTool } from "../src/types.js";

const catalog: CatalogTool[] = [
  {
    id: "filesystem.read_file",
    serverId: "filesystem",
    name: "read_file",
    description: "Read a file from the workspace by path.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.list_dir",
    serverId: "filesystem",
    name: "list_dir",
    description: "List files and folders inside a directory.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.search_files",
    serverId: "filesystem",
    name: "search_files",
    description: "Search for files by name glob in the workspace.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.delete_file",
    serverId: "filesystem",
    name: "delete_file",
    description: "Delete a file from the workspace.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.move_file",
    serverId: "filesystem",
    name: "move_file",
    description: "Move or rename a file in the workspace.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.write_file",
    serverId: "filesystem",
    name: "write_file",
    description: "Write text content into a workspace file.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "github.search_issues",
    serverId: "github",
    name: "search_issues",
    description: "Search GitHub issues with keywords and filters.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  },
  {
    id: "calendar.find_free_slot",
    serverId: "calendar",
    name: "find_free_slot",
    description: "Find the next free meeting slot for attendees.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  },
  {
    id: "docs.find_api_reference",
    serverId: "docs",
    name: "find_api_reference",
    description: "Find API reference pages for a symbol or endpoint.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "docs.search_docs",
    serverId: "docs",
    name: "search_docs",
    description: "Search product documentation with a query.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "slack.send_message",
    serverId: "slack",
    name: "send_message",
    description: "Send a message to a Slack channel.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  },
  {
    id: "browser.navigate",
    serverId: "browser",
    name: "navigate",
    description: "Open a URL in the browser.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "calendar.create_event",
    serverId: "calendar",
    name: "create_event",
    description: "Create a calendar event with title and time range.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  }
];

describe("selectTools", () => {
  it("prefers name matches over description-only matches", () => {
    const selection = selectTools("read the README file", catalog, 2);

    expect(selection[0]?.id).toBe("filesystem.read_file");
    expect(selection[0]?.score).toBeGreaterThan(selection[1]?.score ?? 0);
  });

  it("returns server-relevant tools for issue search", () => {
    const selection = selectTools("search github issues for MCP bugs", catalog, 2);

    expect(selection[0]?.id).toBe("github.search_issues");
  });

  it("does not let generic find verbs outrank domain matches", () => {
    const selection = selectTools("Find and read the repository README file.", catalog, 3);

    expect(selection[0]?.id).toBe("filesystem.read_file");
    expect(selection.map((tool) => tool.id)).not.toContain("calendar.find_free_slot");
  });

  it("ranks github issue search above calendar find tools", () => {
    const selection = selectTools(
      "Find open issues mentioning MCP context window problems.",
      catalog,
      3
    );

    expect(selection[0]?.id).toBe("github.search_issues");
    expect(selection.map((tool) => tool.id)).not.toContain("calendar.find_free_slot");
  });

  it("disambiguates sibling file tools by action", () => {
    const selection = selectTools("List the TypeScript files in the src directory.", catalog, 3);

    expect(selection[0]?.id).toBe("filesystem.list_dir");
    expect(selection.map((tool) => tool.id)).not.toContain("filesystem.delete_file");
    expect(selection.map((tool) => tool.id)).not.toContain("filesystem.move_file");
  });

  it("keeps read siblings away from delete/move tools", () => {
    const selection = selectTools("Find and read the repository README file.", catalog, 3);

    expect(selection[0]?.id).toBe("filesystem.read_file");
    expect(selection.map((tool) => tool.id)).not.toContain("filesystem.delete_file");
    expect(selection.map((tool) => tool.id)).not.toContain("filesystem.move_file");
    expect(selection.map((tool) => tool.id)).not.toContain("filesystem.write_file");
  });

  it("prefers docs search for documentation queries", () => {
    const selection = selectTools(
      "Search product documentation for progressive tool discovery.",
      catalog,
      2
    );

    expect(selection[0]?.id).toBe("docs.search_docs");
  });

  it("routes slack and calendar intents to the right domains", () => {
    expect(selectTools("Send a Slack message about the benchmark results.", catalog, 1)[0]?.id).toBe(
      "slack.send_message"
    );
    expect(
      selectTools("Create a calendar event for the project review meeting.", catalog, 1)[0]?.id
    ).toBe("calendar.create_event");
  });

  it("routes browser open intents to navigate", () => {
    const selection = selectTools("Open the GitHub issues page in the browser.", catalog, 2);

    expect(selection[0]?.id).toBe("browser.navigate");
  });

  it("respects the result limit", () => {
    const selection = selectTools("file directory github issues", catalog, 1);
    expect(selection).toHaveLength(1);
  });
});
