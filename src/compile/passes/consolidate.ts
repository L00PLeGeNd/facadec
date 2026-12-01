import type { CompiledFamily, CompiledTool } from "../../types.js";

export function consolidateTools(tools: CompiledTool[]): CompiledFamily[] {
  const grouped = new Map<string, CompiledTool[]>();

  for (const tool of tools) {
    const familyKey = familyKeyFor(tool);
    const current = grouped.get(familyKey) ?? [];
    current.push(tool);
    grouped.set(familyKey, current);
  }

  return [...grouped.entries()].map(([familyKey, familyTools]) => ({
    id: `${familyKey}#family`,
    name: familyKey,
    description: buildFamilyDescription(familyKey, familyTools),
    toolIds: familyTools.map((tool) => tool.id)
  }));
}

function familyKeyFor(tool: CompiledTool): string {
  const underlying = tool.underlyingToolIds[0];
  if (underlying?.includes(".")) {
    return underlying.split(".")[0] ?? "misc";
  }
  return tool.id.split(".")[0] ?? "misc";
}

function buildFamilyDescription(familyKey: string, tools: CompiledTool[]): string {
  const toolNames = tools.map((tool) => tool.name).join(", ");
  return `${familyKey} family for related capabilities: ${toolNames}.`;
}
