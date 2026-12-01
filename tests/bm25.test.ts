import { describe, expect, it } from "vitest";

import { buildBm25Index, recallBm25, scoreBm25 } from "../src/retrieve/bm25.js";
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
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" } },
      required: ["query"]
    },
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

describe("bm25", () => {
  it("ranks github issue search above calendar for issue queries", () => {
    const index = buildBm25Index(catalog);
    const hits = scoreBm25(index, "search github issues for MCP bugs");
    expect(hits[0]?.toolId).toBe("github.search_issues");
  });

  it("recalls filesystem read for readme queries", () => {
    const recalled = recallBm25(catalog, "read the README file by path", 2);
    expect(recalled.map((tool) => tool.id)).toContain("filesystem.read_file");
  });
});
