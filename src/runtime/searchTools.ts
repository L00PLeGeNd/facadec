import { compileCatalog } from "../compile/compileCatalog.js";
import { selectTools } from "../compile/passes/select.js";

import type { CatalogTool, CompiledSurface, RankedTool } from "../types.js";

export interface SearchToolsResult {
  query: string;
  matches: Array<{
    id: string;
    name: string;
    serverId: string;
    description: string;
    score: number;
    compiledId: string;
  }>;
  surface: CompiledSurface;
}

export function searchTools(
  catalog: CatalogTool[],
  query: string,
  limit = 5
): SearchToolsResult {
  const selected: RankedTool[] = selectTools(query, catalog, limit);
  const surface = compileCatalog(query, catalog, limit);

  return {
    query,
    matches: selected.map((tool) => ({
      id: tool.id,
      name: tool.name,
      serverId: tool.serverId,
      description: tool.description,
      score: tool.score,
      compiledId: `${tool.id}#compiled`
    })),
    surface
  };
}
