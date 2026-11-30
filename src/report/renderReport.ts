import type { BenchmarkReport } from "../types.js";

export function renderBenchmarkReport(report: BenchmarkReport): string {
  const lines: string[] = [];

  lines.push("# facadec benchmark");
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push(`- Tasks: ${report.summary.taskCount}`);
  lines.push(`- Raw tools: ${report.summary.rawToolCount}`);
  lines.push(`- Raw catalog token estimate: ${report.summary.rawTokenEstimate}`);
  lines.push(`- Compiled facade token estimate (avg per task): ${report.summary.compiledTokenEstimate}`);
  lines.push(
    `- Compression ratio: ${
      report.summary.compiledTokenEstimate === 0
        ? "n/a"
        : `${(report.summary.rawTokenEstimate / report.summary.compiledTokenEstimate).toFixed(1)}x`
    }`
  );
  lines.push(`- Raw hit rate: ${report.summary.rawHitCount}/${report.summary.taskCount}`);
  lines.push(`- Compiled hit rate: ${report.summary.compiledHitCount}/${report.summary.taskCount}`);
  lines.push("");
  lines.push("## Tasks");
  lines.push("");

  for (const task of report.tasks) {
    lines.push(`### ${task.taskId}`);
    lines.push(`- Query: ${task.query}`);
    lines.push(`- Expected: ${task.expectedToolNames.join(", ")}`);
    lines.push(`- Raw top tools: ${task.rawTopToolIds.join(", ") || "(none)"}`);
    lines.push(`- Compiled underlying tools: ${task.compiledUnderlyingToolIds.join(", ") || "(none)"}`);
    lines.push(`- Raw hit: ${task.rawHit ? "yes" : "no"}`);
    lines.push(`- Compiled hit: ${task.compiledHit ? "yes" : "no"}`);
    lines.push(`- Raw token estimate: ${task.rawTokenEstimate}`);
    lines.push(`- Compiled token estimate: ${task.compiledTokenEstimate}`);
    lines.push("");
  }

  return lines.join("\n");
}
