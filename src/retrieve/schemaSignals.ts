import { tokenize } from "./tokenize.js";

/** Property / required names extracted from a JSON Schema-ish inputSchema. */
export function extractSchemaTerms(inputSchema: Record<string, unknown> | undefined): string[] {
  if (!inputSchema || typeof inputSchema !== "object") {
    return [];
  }

  const terms = new Set<string>();

  const required = Array.isArray(inputSchema.required) ? inputSchema.required : [];
  for (const key of required) {
    if (typeof key === "string") {
      for (const term of tokenize(key)) {
        terms.add(term);
      }
    }
  }

  const properties =
    inputSchema.properties && typeof inputSchema.properties === "object"
      ? (inputSchema.properties as Record<string, unknown>)
      : undefined;

  if (properties) {
    for (const [key, prop] of Object.entries(properties)) {
      for (const term of tokenize(key)) {
        terms.add(term);
      }
      if (prop && typeof prop === "object" && !Array.isArray(prop)) {
        const description = (prop as { description?: unknown }).description;
        if (typeof description === "string") {
          for (const term of tokenize(description)) {
            terms.add(term);
          }
        }
      }
    }
  }

  return [...terms];
}

export function schemaOverlapScore(queryTerms: string[], schemaTerms: string[], weight = 3): number {
  if (schemaTerms.length === 0 || queryTerms.length === 0) {
    return 0;
  }

  const schemaSet = new Set(schemaTerms);
  let score = 0;
  for (const term of queryTerms) {
    if (schemaSet.has(term)) {
      score += weight;
    }
  }
  return score;
}
