import { readFile } from "node:fs/promises";

import { z } from "zod";

import type { CompilerConfig } from "../types.js";

const rawToolSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  inputSchema: z.record(z.unknown())
});

const serverConfigSchema = z.object({
  id: z.string().min(1),
  transport: z.enum(["stdio", "http", "sse"]),
  description: z.string().min(1),
  command: z.string().min(1).optional(),
  args: z.array(z.string()).optional(),
  url: z.string().url().optional(),
  mockTools: z.array(rawToolSchema).optional()
}).superRefine((server, ctx) => {
  if (server.transport === "stdio" && !server.command && !server.mockTools?.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "stdio servers need a command or mockTools"
    });
  }

  if ((server.transport === "http" || server.transport === "sse") && !server.url && !server.mockTools?.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `${server.transport} servers need a url or mockTools`
    });
  }
});

const compilerConfigSchema = z.object({
  servers: z.array(serverConfigSchema).min(1)
});

export async function loadConfig(path: string): Promise<CompilerConfig> {
  const raw = await readFile(path, "utf8");
  return parseConfig(raw);
}

export function parseConfig(raw: string): CompilerConfig {
  return compilerConfigSchema.parse(JSON.parse(raw)) satisfies CompilerConfig;
}
