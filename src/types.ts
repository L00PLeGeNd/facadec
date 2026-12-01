export type ServerId = string;
export type ToolId = string;

export interface ServerConfig {
  id: ServerId;
  transport: "stdio" | "http" | "sse";
  description: string;
  command?: string;
  args?: string[];
  url?: string;
  mockTools?: RawToolSchema[];
}

export interface CompilerConfig {
  servers: ServerConfig[];
}

export interface RawToolSchema {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface CatalogTool {
  id: ToolId;
  serverId: ServerId;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  sourceTransport: ServerConfig["transport"];
}

export interface CompiledTool {
  id: ToolId;
  /** Content-addressed id stable across surfaces for the same underlying tool. */
  stableId: string;
  name: string;
  description: string;
  underlyingToolIds: ToolId[];
  inputSchema: Record<string, unknown>;
  compileMetadata: {
    rawDescription: string;
    rewriteReason: string;
    selectedForQuery: string;
    capabilities?: string[];
    dedupedFrom?: ToolId[];
    passNotes?: string[];
  };
}

export interface CompiledFamily {
  id: string;
  name: string;
  description: string;
  toolIds: ToolId[];
}

export interface FacadeTool {
  id: ToolId;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  familyIds: string[];
  underlyingToolIds: ToolId[];
}

export interface RankedTool extends CatalogTool {
  score: number;
  scoreBreakdown: {
    name: number;
    description: number;
    server: number;
  };
}

export interface BenchmarkTask {
  id: string;
  query: string;
  expectedToolNames: string[];
}

export interface CompileDiagnostic {
  pass: string;
  level: "info" | "warn" | "error";
  message: string;
  toolId?: ToolId;
}

export interface CompilePassTrace {
  pass: string;
  inputCount: number;
  outputCount: number;
  notes?: string[];
}

export interface CompiledSurface {
  surfaceId: string;
  query: string;
  rawToolCount: number;
  selectedToolCount: number;
  tools: CompiledTool[];
  families: CompiledFamily[];
  facadeTools: FacadeTool[];
  diagnostics?: CompileDiagnostic[];
  passTrace?: CompilePassTrace[];
}

export interface BenchmarkTaskResult {
  taskId: string;
  query: string;
  expectedToolNames: string[];
  rawTopToolIds: ToolId[];
  compiledUnderlyingToolIds: ToolId[];
  rawHit: boolean;
  compiledHit: boolean;
  rawTokenEstimate: number;
  compiledTokenEstimate: number;
}

export interface BenchmarkSummary {
  taskCount: number;
  rawToolCount: number;
  rawTokenEstimate: number;
  compiledTokenEstimate: number;
  rawHitCount: number;
  compiledHitCount: number;
}

export interface BenchmarkReport {
  summary: BenchmarkSummary;
  tasks: BenchmarkTaskResult[];
}
