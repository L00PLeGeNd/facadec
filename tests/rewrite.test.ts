import { describe, expect, it } from "vitest";

import { rewriteTools } from "../src/compile/passes/rewrite.js";
import type { RankedTool } from "../src/types.js";

const rankedTool: RankedTool = {
  id: "github.search_issues",
  serverId: "github",
  name: "search_issues",
  description: "Search GitHub issues with keywords and filters.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string" }
    },
    required: ["query"]
  },
  sourceTransport: "http",
  score: 23,
  scoreBreakdown: {
    name: 12,
    description: 9,
    server: 2
  }
};

describe("rewriteTools", () => {
  it("creates a compiled tool with preserved schema", () => {
    const compiled = rewriteTools(
      "search github issues for MCP context problems",
      [rankedTool],
      "s_test"
    );

    expect(compiled).toHaveLength(1);
    expect(compiled[0]?.id).toBe("github.search_issues#s_test");
    expect(compiled[0]?.stableId).toMatch(/^st_[a-f0-9]{12}$/);
    expect(compiled[0]?.inputSchema).toEqual(rankedTool.inputSchema);
    expect(compiled[0]?.underlyingToolIds).toEqual([rankedTool.id]);
  });

  it("rewrites descriptions into a task-facing summary", () => {
    const compiled = rewriteTools(
      "search github issues for MCP context problems",
      [rankedTool],
      "s_test"
    );

    expect(compiled[0]?.description).toContain("search issues");
    expect(compiled[0]?.description).toContain("Use when the task clearly matches this capability.");
  });

  it("records why the tool survived compilation", () => {
    const compiled = rewriteTools(
      "search github issues for MCP context problems",
      [rankedTool],
      "s_test"
    );

    expect(compiled[0]?.compileMetadata.rewriteReason).toContain("name match");
    expect(compiled[0]?.compileMetadata.rewriteReason).toContain("description match");
    expect(compiled[0]?.compileMetadata.rewriteReason).toContain("server match");
  });
});
