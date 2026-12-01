import type { CompiledFamily, CompiledTool, FacadeTool } from "../../types.js";

export function generateFacadeTools(families: CompiledFamily[], tools: CompiledTool[]): FacadeTool[] {
  const familyIds = families.map((family) => family.id);
  const underlyingToolIds = tools.flatMap((tool) => tool.underlyingToolIds);

  return [
    {
      id: "meta.search_tools",
      name: "search_tools",
      description: `Search ${families.length} compiled tool families and return the most relevant matches for a task.`,
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          limit: { type: "integer", minimum: 1 }
        },
        required: ["query"]
      },
      familyIds,
      underlyingToolIds
    },
    {
      id: "meta.describe_tool",
      name: "describe_tool",
      description:
        "Expand one compiled tool or family into its full schema and provenance details. Pass surfaceId from search_tools when available.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          surfaceId: {
            type: "string",
            description: "Compiled surface id returned by search_tools for this match."
          }
        },
        required: ["id"]
      },
      familyIds,
      underlyingToolIds
    },
    {
      id: "meta.call_tool",
      name: "call_tool",
      description:
        "Call the selected compiled tool and dispatch the request to its underlying raw tool. Pass surfaceId from search_tools when available.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          arguments: { type: "object" },
          surfaceId: {
            type: "string",
            description: "Compiled surface id returned by search_tools for this match."
          }
        },
        required: ["id", "arguments"]
      },
      familyIds,
      underlyingToolIds
    }
  ];
}
