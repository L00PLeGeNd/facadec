import { createSurfaceId } from "../surfaceId.js";
import { DEFAULT_PASSES } from "./passes.js";

import type { CompilePass, CompileState } from "./types.js";
import type { CatalogTool, CompiledSurface, RankedTool } from "../../types.js";

export interface RunCompilePipelineOptions {
  limit?: number;
  selected?: RankedTool[];
  surfaceId?: string;
  passes?: CompilePass[];
}

export function createInitialCompileState(
  query: string,
  catalog: CatalogTool[],
  options: RunCompilePipelineOptions = {}
): CompileState {
  return {
    query,
    surfaceId: options.surfaceId ?? createSurfaceId(),
    limit: options.limit ?? 5,
    catalog,
    normalized: [],
    validated: [],
    analyzed: [],
    selected: [],
    rewritten: [],
    deduped: [],
    families: [],
    facadeTools: [],
    diagnostics: [],
    passTrace: [],
    preselected: options.selected
  };
}

export function runCompilePipeline(
  query: string,
  catalog: CatalogTool[],
  options: RunCompilePipelineOptions = {}
): CompiledSurface {
  const passes = options.passes ?? DEFAULT_PASSES;
  let state = createInitialCompileState(query, catalog, options);

  for (const pass of passes) {
    state = pass.run(state);
  }

  return {
    surfaceId: state.surfaceId,
    query: state.query,
    rawToolCount: state.catalog.length,
    selectedToolCount: state.selected.length,
    tools: state.deduped,
    families: state.families,
    facadeTools: state.facadeTools,
    diagnostics: state.diagnostics,
    passTrace: state.passTrace
  };
}
