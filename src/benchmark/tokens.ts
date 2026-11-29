import type { CatalogTool, CompiledSurface } from "../types.js";

export function estimateRawCatalogTokens(catalog: CatalogTool[]): number {
  return estimateTextTokens(
    JSON.stringify(
      catalog.map((tool) => ({
        id: tool.id,
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema
      }))
    )
  );
}

export function estimateCompiledSurfaceTokens(compiled: CompiledSurface): number {
  return estimateTextTokens(
    JSON.stringify(
      compiled.facadeTools.map((tool) => ({
        id: tool.id,
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema
      }))
    )
  );
}

export function estimateTextTokens(value: string): number {
  return Math.ceil(value.length / 4);
}
