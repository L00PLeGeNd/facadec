import { countJsonTokens, countTokens } from "./tokenizer.js";

import type { CatalogTool, CompiledSurface } from "../types.js";

export function estimateRawCatalogTokens(catalog: CatalogTool[]): number {
  return countJsonTokens(
    catalog.map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }))
  );
}

export function estimateCompiledSurfaceTokens(compiled: CompiledSurface): number {
  return countJsonTokens(
    compiled.facadeTools.map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }))
  );
}

/** @deprecated Prefer countTokens from tokenizer.ts — kept for call-site compatibility. */
export function estimateTextTokens(value: string): number {
  return countTokens(value);
}

export { countTokens, countJsonTokens } from "./tokenizer.js";
