import { round } from "./stats.js";

import type { ArmSummary, ComparisonBenchmarkReport } from "./comparisonTypes.js";

export function renderComparisonReport(report: ComparisonBenchmarkReport): string {
  const lines: string[] = [];
  lines.push("# facadec comparison benchmark");
  lines.push("");
  lines.push("## Experiment setup");
  lines.push("");
  lines.push(`- Tokenizer: \`${report.meta.tokenizer}\` (measured, not char/4 estimate)`);
  lines.push(`- Catalog size: ${report.meta.catalogSize}`);
  lines.push(`- Tasks: ${report.meta.taskCount}`);
  lines.push(`- K: ${report.meta.k}`);
  lines.push(`- Runs: ${report.meta.runs} (mean ± stdev below)`);
  lines.push(
    `- Arms: raw MCP · lazy loading · facadec rules (baseline) · facadec hybrid (enhanced)`
  );
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push(
    "| Arm | Hit rate | MRR | P@K | Wrong top-1 | Tokens (full path) | Latency ms | Exec success |"
  );
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");

  for (const arm of report.arms) {
    lines.push(
      `| ${arm.arm} | ${fmtRate(arm.hitRate)} | ${fmtMean(arm.mrr)} | ${fmtMean(arm.precisionAtK)} | ${fmtRate(arm.wrongTop1Rate)} | ${fmtMean(arm.tokenCost, 1)} | ${fmtMean(arm.latencyMs, 2)} | ${fmtRate(arm.executionSuccessRate)} |`
    );
  }

  lines.push("");
  lines.push("## Notes");
  lines.push("");
  lines.push(
    "- Token totals include exposure + discovery + describe + call for a full tool-use path."
  );
  lines.push(
    "- Raw exposes the entire catalog every turn; lazy pays for on-demand schema loads; facadec pays for search/describe/call over three meta-tools."
  );
  lines.push(
    "- Retrieval accuracy uses the same task expectations across arms; selection strategy differs per arm as listed in meta."
  );
  lines.push("");

  return lines.join("\n");
}

function fmtMean(stat: ArmSummary["mrr"], digits = 3): string {
  return `${round(stat.mean, digits)} ± ${round(stat.stdev, digits)}`;
}

function fmtRate(stat: ArmSummary["hitRate"]): string {
  return `${round(stat.mean * 100, 1)}% ± ${round(stat.stdev * 100, 1)}`;
}
