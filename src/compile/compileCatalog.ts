import { runCompilePipeline, type RunCompilePipelineOptions } from "./pipeline/runPipeline.js";

import type { CatalogTool, CompiledSurface, RankedTool } from "../types.js";

export interface CompileCatalogOptions extends RunCompilePipelineOptions {
  limit?: number;
  /** When provided, skip selectTools and compile these ranked tools. */
  selected?: RankedTool[];
  surfaceId?: string;
}

export function compileCatalog(
  query: string,
  catalog: CatalogTool[],
  limitOrOptions: number | CompileCatalogOptions = 5
): CompiledSurface {
  const options: CompileCatalogOptions =
    typeof limitOrOptions === "number" ? { limit: limitOrOptions } : limitOrOptions;

  return runCompilePipeline(query, catalog, options);
}
