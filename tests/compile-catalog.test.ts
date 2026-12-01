import { describe, expect, it } from "vitest";

import { compileCatalog } from "../src/compile/compileCatalog.js";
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
    id: "github.search_issues",
    serverId: "github",
    name: "search_issues",
    description: "Search GitHub issues with keywords and filters.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  }
];

describe("compileCatalog", () => {
  it("returns a compiled surface with selected tools", () => {
    const compiled = compileCatalog("search github issues for MCP context problems", catalog, 2);

    expect(compiled.query).toContain("github issues");
    expect(compiled.rawToolCount).toBe(2);
    expect(compiled.selectedToolCount).toBe(1);
    expect(compiled.tools[0]?.name).toBe("search_issues");
    expect(compiled.families[0]?.id).toBe("github#family");
    expect(compiled.facadeTools.map((tool) => tool.name)).toEqual([
      "search_tools",
      "describe_tool",
      "call_tool"
    ]);
  });

  it("produces surface-scoped compiled tool ids", () => {
    const compiled = compileCatalog("search github issues for MCP context problems", catalog, {
      limit: 2,
      surfaceId: "s_fixed"
    });
    expect(compiled.surfaceId).toBe("s_fixed");
    expect(compiled.tools[0]?.id).toBe("github.search_issues#s_fixed");
  });

  it("reuses preselected tools without selecting again", () => {
    const selected = [
      {
        ...catalog[0]!,
        score: 99,
        scoreBreakdown: { name: 10, description: 10, server: 0 }
      }
    ];
    const compiled = compileCatalog("ignored query about github", catalog, {
      limit: 2,
      selected,
      surfaceId: "s_pre"
    });
    expect(compiled.tools).toHaveLength(1);
    expect(compiled.tools[0]?.name).toBe("read_file");
    expect(compiled.tools[0]?.id).toBe("filesystem.read_file#s_pre");
  });

  it("emits passTrace for the compile pipeline", () => {
    const compiled = compileCatalog("search github issues for MCP context problems", catalog, 2);
    expect(compiled.passTrace?.map((pass) => pass.pass)).toEqual([
      "normalize",
      "validate",
      "analyze",
      "select",
      "rewrite",
      "deduplicate",
      "consolidate",
      "generate"
    ]);
    expect(compiled.tools[0]?.stableId).toMatch(/^st_[a-f0-9]{12}$/);
  });
});
