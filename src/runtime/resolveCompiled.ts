import { legacyCompiledToolId } from "../compile/surfaceId.js";

import type { CompiledSurface, CompiledTool } from "../types.js";

/** Whether `id` refers to this compiled tool (including legacy `#compiled` aliases). */
export function matchesCompiledTool(tool: CompiledTool, id: string): boolean {
  if (tool.id === id || tool.name === id || tool.stableId === id) {
    return true;
  }

  for (const underlyingId of tool.underlyingToolIds) {
    if (id === underlyingId) {
      return true;
    }

    if (id === legacyCompiledToolId(underlyingId)) {
      return true;
    }

    if (id.startsWith(`${underlyingId}#`)) {
      return true;
    }
  }

  return false;
}

export function findCompiledTool(
  surface: CompiledSurface,
  id: string
): CompiledTool | undefined {
  return surface.tools.find((tool) => matchesCompiledTool(tool, id));
}

export function surfaceContainsId(surface: CompiledSurface, id: string): boolean {
  if (
    surface.facadeTools.some(
      (tool) => tool.id === id || tool.name === id || tool.id === `meta.${id}`
    )
  ) {
    return true;
  }

  if (surface.families.some((family) => family.id === id || family.name === id)) {
    return true;
  }

  return Boolean(findCompiledTool(surface, id));
}
