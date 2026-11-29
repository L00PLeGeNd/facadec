import type { CompiledFamily, CompiledTool } from "../../types.js";

export function consolidateTools(tools: CompiledTool[]): CompiledFamily[] {
  const grouped = new Map<string, CompiledTool[]>();

  for (const tool of tools) {
    const familyKey = tool.id.split(".")[0] ?? "misc";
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

function buildFamilyDescription(familyKey: string, tools: CompiledTool[]): string {
  const toolNames = tools.map((tool) => tool.name).join(", ");
  return `${familyKey} family for related capabilities: ${toolNames}.`;
}
