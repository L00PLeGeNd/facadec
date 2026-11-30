import { describe, expect, it } from "vitest";

import { runBenchmark } from "../src/benchmark/runBenchmark.js";
import { renderBenchmarkReport } from "../src/report/renderReport.js";
import type { BenchmarkTask, CatalogTool } from "../src/types.js";

const catalog: CatalogTool[] = [
  {
    id: "filesystem.read_file",
    serverId: "filesystem",
    name: "read_file",
    description: "Read a file from the workspace by path.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "filesystem.list_dir",
    serverId: "filesystem",
    name: "list_dir",
    description: "List files and folders inside a directory.",
    inputSchema: { type: "object" },
    sourceTransport: "stdio"
  },
  {
    id: "github.search_issues",
    serverId: "github",
    name: "search_issues",
    description: "Search GitHub issues with keywords and filters.",
    inputSchema: { type: "object" },
    sourceTransport: "http"
  }
];

const tasks: BenchmarkTask[] = [
  {
    id: "find-readme",
    query: "Find and read the repository README file.",
    expectedToolNames: ["read_file"]
  },
  {
    id: "find-issues",
    query: "Search github issues for MCP context problems.",
    expectedToolNames: ["search_issues"]
  }
];

describe("runBenchmark", () => {
  it("reports hit counts and token estimates", () => {
    const report = runBenchmark(catalog, tasks, 2);

    expect(report.summary.taskCount).toBe(2);
    expect(report.summary.rawToolCount).toBe(3);
    expect(report.summary.rawTokenEstimate).toBeGreaterThan(0);
    expect(report.summary.compiledTokenEstimate).toBeGreaterThan(0);
    expect(report.summary.rawHitCount).toBe(2);
    expect(report.summary.compiledHitCount).toBe(2);
  });

  it("renders a markdown report", () => {
    const report = runBenchmark(catalog, tasks, 2);
    const markdown = renderBenchmarkReport(report);

    expect(markdown).toContain("# facadec benchmark");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("### find-readme");
  });
});
