import { describe, expect, it } from "vitest";

import { generateFacadeTools } from "../src/compile/passes/facade.js";
import type { CompiledFamily, CompiledTool } from "../src/types.js";

const families: CompiledFamily[] = [
  {
    id: "github#family",
    name: "github",
    description: "github family",
    toolIds: ["github.search_issues#compiled"]
  }
];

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
  }
];

describe("generateFacadeTools", () => {
  it("emits the three MVP meta-tools", () => {
    const facadeTools = generateFacadeTools(families, tools);

    expect(facadeTools.map((tool) => tool.name)).toEqual([
      "search_tools",
      "describe_tool",
      "call_tool"
    ]);
  });

  it("carries family and underlying tool references", () => {
    const facadeTools = generateFacadeTools(families, tools);

    expect(facadeTools[0]?.familyIds).toEqual(["github#family"]);
    expect(facadeTools[0]?.underlyingToolIds).toEqual(["github.search_issues"]);
  });
});
