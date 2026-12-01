import { describe, expect, it } from "vitest";

import { consolidateTools } from "../src/compile/passes/consolidate.js";
import type { CompiledTool } from "../src/types.js";

const tools: CompiledTool[] = [
  {
    id: "github.search_issues#compiled",
    stableId: "st_github_search",
    name: "search_issues",
    description: "search issues",
    underlyingToolIds: ["github.search_issues"],
    inputSchema: { type: "object" },
    compileMetadata: {
      rawDescription: "Search GitHub issues.",
      rewriteReason: "Selected because of name match.",
      selectedForQuery: "search github issues"
    }
  },
  {
    id: "github.get_pull_request#compiled",
    stableId: "st_github_pr",
    name: "get_pull_request",
    description: "get pull request",
    underlyingToolIds: ["github.get_pull_request"],
    inputSchema: { type: "object" },
    compileMetadata: {
      rawDescription: "Read a pull request.",
      rewriteReason: "Selected because of server match.",
      selectedForQuery: "search github issues"
    }
  },
  {
    id: "filesystem.read_file#compiled",
    stableId: "st_fs_read",
    name: "read_file",
    description: "read file",
    underlyingToolIds: ["filesystem.read_file"],
    inputSchema: { type: "object" },
    compileMetadata: {
      rawDescription: "Read a file.",
      rewriteReason: "Selected because of name match.",
      selectedForQuery: "read a file"
    }
  }
];

describe("consolidateTools", () => {
  it("groups compiled tools into server-scoped families", () => {
    const families = consolidateTools(tools);

    expect(families).toHaveLength(2);
    expect(families[0]?.id).toBe("github#family");
    expect(families[0]?.toolIds).toContain("github.search_issues#compiled");
    expect(families[0]?.toolIds).toContain("github.get_pull_request#compiled");
  });
});
