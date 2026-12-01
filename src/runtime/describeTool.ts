import { findCompiledTool } from "./resolveCompiled.js";

import type { CatalogTool, CompiledSurface, FacadeTool } from "../types.js";

export type DescribeToolResult =
  | {
      kind: "facade";
      tool: FacadeTool;
    }
  | {
      kind: "compiled";
      tool: CompiledSurface["tools"][number];
      underlying: CatalogTool[];
      surfaceId: string;
    }
  | {
      kind: "family";
      family: CompiledSurface["families"][number];
      tools: CompiledSurface["tools"];
      surfaceId: string;
    }
  | {
      kind: "raw";
      tool: CatalogTool;
    };

export function describeTool(
  id: string,
  catalog: CatalogTool[],
  surface: CompiledSurface
): DescribeToolResult {
  const facade = surface.facadeTools.find(
    (tool) => tool.id === id || tool.name === id || tool.id === `meta.${id}`
  );
  if (facade) {
    return { kind: "facade", tool: facade };
  }

  const family = surface.families.find((item) => item.id === id || item.name === id);
  if (family) {
    const tools = surface.tools.filter((tool) => family.toolIds.includes(tool.id));
    return { kind: "family", family, tools, surfaceId: surface.surfaceId };
  }

  const compiled = findCompiledTool(surface, id);
  if (compiled) {
    const underlying = compiled.underlyingToolIds
      .map((toolId) => catalog.find((tool) => tool.id === toolId))
      .filter((tool): tool is CatalogTool => Boolean(tool));
    return { kind: "compiled", tool: compiled, underlying, surfaceId: surface.surfaceId };
  }

  const raw =
    catalog.find((tool) => tool.id === id) ??
    catalog.find((tool) => tool.name === id) ??
    catalog.find((tool) => `${tool.serverId}.${tool.name}` === id);

  if (!raw) {
    throw new Error(`Unknown tool id: ${id}`);
  }

  return { kind: "raw", tool: raw };
}
