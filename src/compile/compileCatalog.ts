import { consolidateTools } from "./passes/consolidate.js";
import { generateFacadeTools } from "./passes/facade.js";
import { rewriteTools } from "./passes/rewrite.js";
import { selectTools } from "./passes/select.js";

import type { CatalogTool, CompiledSurface } from "../types.js";

export function compileCatalog(query: string, catalog: CatalogTool[], limit = 5): CompiledSurface {
  const selected = selectTools(query, catalog, limit);
  const tools = rewriteTools(query, selected);
  const families = consolidateTools(tools);
  const facadeTools = generateFacadeTools(families, tools);

  return {
    query,
    rawToolCount: catalog.length,
    selectedToolCount: selected.length,
    tools,
    families,
    facadeTools
  };
}
