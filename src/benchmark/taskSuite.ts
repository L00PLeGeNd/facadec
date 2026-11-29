import { readFile } from "node:fs/promises";

import { z } from "zod";

import type { BenchmarkTask } from "../types.js";

const benchmarkTaskSchema = z.object({
  id: z.string().min(1),
  query: z.string().min(1),
  expectedToolNames: z.array(z.string().min(1)).min(1)
});

const benchmarkTaskSuiteSchema = z.array(benchmarkTaskSchema).min(1);

export async function loadTaskSuite(path: string): Promise<BenchmarkTask[]> {
  const raw = await readFile(path, "utf8");
  return benchmarkTaskSuiteSchema.parse(JSON.parse(raw)) satisfies BenchmarkTask[];
}
