import { describe, expect, it } from "vitest";

import { compileCatalog } from "../src/compile/compileCatalog.js";
import type { CatalogTool } from "../src/types.js";

describe("deduplicate pass", () => {
  it("merges equivalent tools from different servers", () => {
    const catalog: CatalogTool[] = [
      {
        id: "fs_a.read_file",
        serverId: "fs_a",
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
        id: "fs_b.read_file",
        serverId: "fs_b",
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

    const compiled = compileCatalog("read the README file by path", catalog, {
      limit: 5,
      surfaceId: "s_dedupe",
      selected: [
        {
          ...catalog[0]!,
          score: 20,
          scoreBreakdown: { name: 10, description: 5, server: 5 }
        },
        {
          ...catalog[1]!,
          score: 18,
          scoreBreakdown: { name: 10, description: 5, server: 3 }
        }
      ]
    });

    expect(compiled.tools).toHaveLength(1);
    expect(compiled.tools[0]?.name).toBe("read_file");
    expect(compiled.tools[0]?.underlyingToolIds.sort()).toEqual([
      "fs_a.read_file",
      "fs_b.read_file"
    ]);
    expect(compiled.tools[0]?.compileMetadata.dedupedFrom?.length).toBe(1);
  });
});
