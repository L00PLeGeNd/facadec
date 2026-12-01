import { inferToolActions } from "../../retrieve/intent.js";
import { selectTools } from "../../retrieve/selectTools.js";
import { consolidateTools } from "../passes/consolidate.js";
import { generateFacadeTools } from "../passes/facade.js";
import { rewriteTools } from "../passes/rewrite.js";
import { toolFingerprint } from "../stableId.js";

import type { AnalyzedTool, CompilePass, CompileState } from "./types.js";
import type { CompiledTool, RankedTool } from "../../types.js";

function trace(
  state: CompileState,
  pass: string,
  inputCount: number,
  outputCount: number,
  notes?: string[]
): CompileState {
  return {
    ...state,
    passTrace: [...state.passTrace, { pass, inputCount, outputCount, notes }]
  };
}

export const normalizePass: CompilePass = {
  name: "normalize",
  run(state) {
    const normalized = state.catalog.map((tool) => ({
      ...tool,
      id: tool.id.trim(),
      name: tool.name.trim(),
      description: tool.description.replace(/\s+/g, " ").trim(),
      serverId: tool.serverId.trim(),
      inputSchema:
        tool.inputSchema && typeof tool.inputSchema === "object"
          ? tool.inputSchema
          : { type: "object" }
    }));

    return trace(
      { ...state, normalized },
      "normalize",
      state.catalog.length,
      normalized.length,
      ["trim metadata", "default object schema"]
    );
  }
};

export const validatePass: CompilePass = {
  name: "validate",
  run(state) {
    const validated = [];
    const diagnostics = [...state.diagnostics];

    for (const tool of state.normalized) {
      if (!tool.name) {
        diagnostics.push({
          pass: "validate",
          level: "error",
          message: "tool missing name",
          toolId: tool.id
        });
        continue;
      }

      if (!tool.serverId) {
        diagnostics.push({
          pass: "validate",
          level: "error",
          message: "tool missing serverId",
          toolId: tool.id
        });
        continue;
      }

      const schemaType = tool.inputSchema.type;
      if (schemaType !== undefined && schemaType !== "object" && !Array.isArray(schemaType)) {
        diagnostics.push({
          pass: "validate",
          level: "warn",
          message: `unusual inputSchema.type=${String(schemaType)}`,
          toolId: tool.id
        });
      }

      validated.push(tool);
    }

    return trace(
      { ...state, validated, diagnostics },
      "validate",
      state.normalized.length,
      validated.length
    );
  }
};

export const analyzePass: CompilePass = {
  name: "analyze",
  run(state) {
    const analyzed: AnalyzedTool[] = state.validated.map((tool) => ({
      ...tool,
      capabilities: [...inferToolActions(tool.name, tool.description)]
    }));

    return trace({ ...state, analyzed }, "analyze", state.validated.length, analyzed.length, [
      "infer action capabilities"
    ]);
  }
};

export const selectPass: CompilePass = {
  name: "select",
  run(state) {
    const selected: RankedTool[] =
      state.preselected ?? selectTools(state.query, state.analyzed, state.limit);

    // Preserve analyze capabilities on ranked tools via compile later.
    return trace({ ...state, selected }, "select", state.analyzed.length, selected.length);
  }
};

export const rewritePass: CompilePass = {
  name: "rewrite",
  run(state) {
    const capabilityById = new Map(state.analyzed.map((tool) => [tool.id, tool.capabilities]));
    const rewritten = rewriteTools(state.query, state.selected, state.surfaceId).map((tool) => {
      const underlyingId = tool.underlyingToolIds[0];
      const capabilities = underlyingId ? capabilityById.get(underlyingId) : undefined;
      return {
        ...tool,
        compileMetadata: {
          ...tool.compileMetadata,
          capabilities,
          passNotes: capabilities?.length
            ? [`capabilities: ${capabilities.join(", ")}`]
            : undefined
        }
      };
    });

    return trace({ ...state, rewritten }, "rewrite", state.selected.length, rewritten.length);
  }
};

export const deduplicatePass: CompilePass = {
  name: "deduplicate",
  run(state) {
    const groups = new Map<string, CompiledTool[]>();

    for (const tool of state.rewritten) {
      const key = toolFingerprint({
        name: tool.name,
        description: tool.compileMetadata.rawDescription,
        inputSchema: tool.inputSchema
      });
      const current = groups.get(key) ?? [];
      current.push(tool);
      groups.set(key, current);
    }

    const deduped: CompiledTool[] = [];
    const notes: string[] = [];

    for (const group of groups.values()) {
      if (group.length === 1) {
        deduped.push(group[0]!);
        continue;
      }

      const primary = [...group].sort((left, right) => left.id.localeCompare(right.id))[0]!;
      const underlying = unique(group.flatMap((tool) => tool.underlyingToolIds));
      const dedupedFrom = unique(group.map((tool) => tool.id).filter((id) => id !== primary.id));

      deduped.push({
        ...primary,
        underlyingToolIds: underlying,
        compileMetadata: {
          ...primary.compileMetadata,
          dedupedFrom,
          passNotes: [
            ...(primary.compileMetadata.passNotes ?? []),
            `deduped ${group.length} equivalent tools`
          ]
        }
      });
      notes.push(`merged ${group.length} → ${primary.id}`);
    }

    return trace(
      { ...state, deduped },
      "deduplicate",
      state.rewritten.length,
      deduped.length,
      notes.length > 0 ? notes : undefined
    );
  }
};

export const consolidatePass: CompilePass = {
  name: "consolidate",
  run(state) {
    const families = consolidateTools(state.deduped);
    return trace({ ...state, families }, "consolidate", state.deduped.length, families.length);
  }
};

export const generatePass: CompilePass = {
  name: "generate",
  run(state) {
    const facadeTools = generateFacadeTools(state.families, state.deduped);
    return trace(
      { ...state, facadeTools },
      "generate",
      state.deduped.length,
      facadeTools.length,
      ["emit search/describe/call facade"]
    );
  }
};

export const DEFAULT_PASSES: CompilePass[] = [
  normalizePass,
  validatePass,
  analyzePass,
  selectPass,
  rewritePass,
  deduplicatePass,
  consolidatePass,
  generatePass
];

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
