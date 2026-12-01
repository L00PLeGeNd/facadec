import { buildBm25Index, recallBm25, scoreBm25 } from "./bm25.js";
import { DOMAIN_HINTS, inferQueryIntent } from "./intent.js";
import { rankToolsRules } from "./rulesRank.js";

import type { CatalogTool, RankedTool } from "../types.js";

export type SelectStrategy = "rules" | "bm25" | "hybrid";

export interface SelectToolsOptions {
  strategy?: SelectStrategy;
  /** Candidate pool size before rule/schema rerank (hybrid only). */
  recallLimit?: number;
  schemaAware?: boolean;
}

/**
 * Multi-stage tool selection:
 * - rules: existing intent/domain/action heuristic
 * - bm25: pure BM25 over name/description/server/schema terms
 * - hybrid: BM25 recall → rules+schema rerank → top-k
 */
export function selectTools(
  query: string,
  catalog: CatalogTool[],
  limit = 5,
  options: SelectToolsOptions = {}
): RankedTool[] {
  const strategy = options.strategy ?? "hybrid";

  if (strategy === "bm25") {
    return selectBm25(query, catalog, limit);
  }

  if (strategy === "rules") {
    return finalize(rankToolsRules(query, catalog, { schemaAware: options.schemaAware }), limit);
  }

  return selectHybrid(query, catalog, limit, options);
}

function selectHybrid(
  query: string,
  catalog: CatalogTool[],
  limit: number,
  options: SelectToolsOptions
): RankedTool[] {
  if (catalog.length === 0) {
    return [];
  }

  const recallLimit = Math.min(
    catalog.length,
    options.recallLimit ?? Math.max(limit * 12, 48)
  );
  const index = buildBm25Index(catalog);
  const candidates = recallBm25(catalog, query, recallLimit, index);

  // If BM25 found nothing useful, fall back to full-catalog rules.
  const pool = candidates.length > 0 ? candidates : catalog;
  const bm25Scores = new Map(scoreBm25(index, query).map((hit) => [hit.toolId, hit.score]));

  const intent = inferQueryIntent(query);
  const ranked = rankToolsRules(query, pool, { schemaAware: options.schemaAware ?? true }).map(
    (tool) => {
      const bm25 = bm25Scores.get(tool.id) ?? 0;
      if (tool.score > 0) {
        // Light BM25 blend so lexical recall still influences near-ties.
        return { ...tool, score: tool.score + bm25 * 0.35 };
      }

      // Preserve strong BM25-only hits for unknown domains (e.g. live echo servers)
      // without reintroducing cross-domain noise when intent already named a domain.
      if (bm25 > 1.2 && allowBm25Residual(intent, tool)) {
        return { ...tool, score: bm25 * 0.5 };
      }

      return tool;
    }
  );

  return finalize(ranked, limit);
}

function allowBm25Residual(
  intent: ReturnType<typeof inferQueryIntent>,
  tool: CatalogTool
): boolean {
  if (intent.domains.size === 0) {
    return true;
  }
  if (intent.domains.has(tool.serverId)) {
    return true;
  }
  // Servers outside the curated DOMAIN_HINTS map (custom MCP upstreams).
  return !(tool.serverId in DOMAIN_HINTS);
}

function selectBm25(query: string, catalog: CatalogTool[], limit: number): RankedTool[] {
  const index = buildBm25Index(catalog);
  const byId = new Map(catalog.map((tool) => [tool.id, tool]));
  const hits = scoreBm25(index, query).slice(0, limit);

  return hits
    .map((hit) => {
      const tool = byId.get(hit.toolId);
      if (!tool) {
        return undefined;
      }
      return {
        ...tool,
        score: hit.score,
        scoreBreakdown: {
          name: hit.score,
          description: 0,
          server: 0
        }
      } satisfies RankedTool;
    })
    .filter((tool): tool is RankedTool => Boolean(tool));
}

function finalize(ranked: RankedTool[], limit: number): RankedTool[] {
  return ranked
    .filter((tool) => tool.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      return left.id.localeCompare(right.id);
    })
    .slice(0, limit);
}
