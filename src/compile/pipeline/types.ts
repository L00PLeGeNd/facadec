import type {
  CatalogTool,
  CompileDiagnostic,
  CompilePassTrace,
  CompiledFamily,
  CompiledTool,
  FacadeTool,
  RankedTool
} from "../../types.js";

export interface AnalyzedTool extends CatalogTool {
  capabilities: string[];
}

export interface CompileState {
  query: string;
  surfaceId: string;
  limit: number;
  catalog: CatalogTool[];
  normalized: CatalogTool[];
  validated: CatalogTool[];
  analyzed: AnalyzedTool[];
  selected: RankedTool[];
  rewritten: CompiledTool[];
  deduped: CompiledTool[];
  families: CompiledFamily[];
  facadeTools: FacadeTool[];
  diagnostics: CompileDiagnostic[];
  passTrace: CompilePassTrace[];
  /** Optional preselected tools — Select pass will reuse them. */
  preselected?: RankedTool[];
}

export interface CompilePass {
  name: string;
  run(state: CompileState): CompileState;
}
