import { describe, expect, it } from "vitest";

import { evaluateRetrieval } from "../src/retrieve/metrics.js";
import { selectTools, type SelectStrategy } from "../src/retrieve/selectTools.js";
import {
  buildSyntheticCatalog,
  syntheticRetrievalTasks
} from "../src/retrieve/syntheticCatalog.js";

describe("retrieval eval on synthetic catalog", () => {
  const catalog = buildSyntheticCatalog(220);
  const tasks = syntheticRetrievalTasks();
  const k = 5;

  it("builds at least 200 tools including core domains", () => {
    expect(catalog.length).toBeGreaterThanOrEqual(200);
    expect(catalog.some((tool) => tool.id === "filesystem.read_file")).toBe(true);
    expect(catalog.some((tool) => tool.id === "noise0.sync_asset")).toBe(true);
  });

  it("compares rules, bm25, and hybrid strategies", () => {
    const reports = (["rules", "bm25", "hybrid"] as SelectStrategy[]).map((strategy) =>
      evaluateRetrieval(
        strategy,
        tasks,
        (query, limit) =>
          selectTools(query, catalog, limit, { strategy }).map((tool) => tool.id),
        k
      )
    );

    const byStrategy = Object.fromEntries(reports.map((report) => [report.strategy, report]));

    // Hybrid should be competitive: high hit rate, low wrong top-1 vs pure BM25 noise.
    expect(byStrategy.hybrid!.summary.hitRate).toBeGreaterThanOrEqual(0.9);
    expect(byStrategy.hybrid!.summary.mrr).toBeGreaterThanOrEqual(0.75);
    expect(byStrategy.hybrid!.summary.wrongTop1Rate).toBeLessThanOrEqual(
      byStrategy.bm25!.summary.wrongTop1Rate + 0.05
    );

    // Rules remain strong on this curated intent set.
    expect(byStrategy.rules!.summary.hitRate).toBeGreaterThanOrEqual(0.8);

    // BM25 alone should still recall most tasks in a 200+ catalog.
    expect(byStrategy.bm25!.summary.hitRate).toBeGreaterThanOrEqual(0.75);
  });

  it("keeps hybrid top-1 correct on hard sibling cases", () => {
    const readme = selectTools("Find and read the repository README file.", catalog, 3, {
      strategy: "hybrid"
    });
    expect(readme[0]?.id).toBe("filesystem.read_file");

    const browser = selectTools("Open the GitHub issues page in the browser.", catalog, 3, {
      strategy: "hybrid"
    });
    expect(browser[0]?.id).toBe("browser.navigate");
  });
});
