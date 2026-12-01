import { tokenize } from "./tokenize.js";
import { extractSchemaTerms } from "./schemaSignals.js";

import type { CatalogTool } from "../types.js";

export interface Bm25Document {
  toolId: string;
  terms: string[];
  length: number;
  termFreq: Map<string, number>;
}

export interface Bm25Index {
  documents: Bm25Document[];
  docFreq: Map<string, number>;
  avgdl: number;
  N: number;
}

export interface Bm25Hit {
  toolId: string;
  score: number;
}

const DEFAULT_K1 = 1.5;
const DEFAULT_B = 0.75;

/** Build a BM25 index over name + description + serverId + schema property names. */
export function buildBm25Index(catalog: CatalogTool[]): Bm25Index {
  const documents = catalog.map((tool) => {
    const terms = [
      ...tokenize(tool.name),
      ...tokenize(tool.description),
      ...tokenize(tool.serverId),
      ...extractSchemaTerms(tool.inputSchema)
    ];
    const termFreq = new Map<string, number>();
    for (const term of terms) {
      termFreq.set(term, (termFreq.get(term) ?? 0) + 1);
    }
    return {
      toolId: tool.id,
      terms,
      length: Math.max(terms.length, 1),
      termFreq
    };
  });

  const docFreq = new Map<string, number>();
  for (const doc of documents) {
    for (const term of doc.termFreq.keys()) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
  }

  const avgdl =
    documents.length === 0
      ? 1
      : documents.reduce((sum, doc) => sum + doc.length, 0) / documents.length;

  return {
    documents,
    docFreq,
    avgdl,
    N: documents.length
  };
}

export function scoreBm25(
  index: Bm25Index,
  query: string,
  options: { k1?: number; b?: number } = {}
): Bm25Hit[] {
  const k1 = options.k1 ?? DEFAULT_K1;
  const b = options.b ?? DEFAULT_B;
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0 || index.N === 0) {
    return [];
  }

  const hits: Bm25Hit[] = [];

  for (const doc of index.documents) {
    let score = 0;
    for (const term of queryTerms) {
      const tf = doc.termFreq.get(term) ?? 0;
      if (tf === 0) {
        continue;
      }
      const df = index.docFreq.get(term) ?? 0;
      const idf = Math.log(1 + (index.N - df + 0.5) / (df + 0.5));
      const denom = tf + k1 * (1 - b + (b * doc.length) / index.avgdl);
      score += idf * ((tf * (k1 + 1)) / denom);
    }
    if (score > 0) {
      hits.push({ toolId: doc.toolId, score });
    }
  }

  return hits.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }
    return left.toolId.localeCompare(right.toolId);
  });
}

export function recallBm25(
  catalog: CatalogTool[],
  query: string,
  limit: number,
  index?: Bm25Index
): CatalogTool[] {
  const built = index ?? buildBm25Index(catalog);
  const byId = new Map(catalog.map((tool) => [tool.id, tool]));
  const hits = scoreBm25(built, query).slice(0, limit);
  return hits
    .map((hit) => byId.get(hit.toolId))
    .filter((tool): tool is CatalogTool => Boolean(tool));
}
