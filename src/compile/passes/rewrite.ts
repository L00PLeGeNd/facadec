import { stableToolId } from "../stableId.js";
import { compiledToolId } from "../surfaceId.js";

import type { CompiledTool, RankedTool } from "../../types.js";

export function rewriteTools(
  query: string,
  tools: RankedTool[],
  surfaceId: string
): CompiledTool[] {
  return tools.map((tool) => ({
    id: compiledToolId(tool.id, surfaceId),
    stableId: stableToolId(tool),
    name: tool.name,
    description: buildCompiledDescription(tool),
    underlyingToolIds: [tool.id],
    inputSchema: tool.inputSchema,
    compileMetadata: {
      rawDescription: tool.description,
      rewriteReason: buildRewriteReason(tool),
      selectedForQuery: query
    }
  }));
}

function buildCompiledDescription(tool: RankedTool): string {
  const action = tool.name.replaceAll("_", " ");
  const summary = tool.description.replace(/\s+/g, " ").trim().replace(/\.$/, "");
  return `${action}: ${summary}. Use when the task clearly matches this capability.`;
}

function buildRewriteReason(tool: RankedTool): string {
  const signals: string[] = [];

  if (tool.scoreBreakdown.name > 0) {
    signals.push("name match");
  }

  if (tool.scoreBreakdown.description > 0) {
    signals.push("description match");
  }

  if (tool.scoreBreakdown.server > 0) {
    signals.push("server match");
  }

  if (signals.length === 0) {
    signals.push("fallback selection");
  }

  return `Selected because of ${signals.join(", ")}.`;
}
