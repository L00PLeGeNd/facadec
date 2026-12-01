import exampleConfig from "../examples/config.example.json";
import exampleTasks from "../bench/tasks/example-tasks.json";
import { normalizeTool } from "../src/catalog/normalizeTool.js";
import { compileCatalog } from "../src/compile/compileCatalog.js";
import { selectTools } from "../src/compile/passes/select.js";
import { estimateJsonTokens } from "./tokensLite.js";
import type { CatalogTool, CompilerConfig } from "../src/types.js";

const PRESET_QUERIES = (exampleTasks as Array<{ query: string }>).slice(0, 4).map((task) => task.query);

const catalog = buildCatalog(exampleConfig as CompilerConfig);
const rawTokenEstimate = estimateJsonTokens(
  catalog.map((tool) => ({
    id: tool.id,
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema
  }))
);

const form = document.querySelector<HTMLFormElement>("#compile-form")!;
const input = document.querySelector<HTMLInputElement>("#query-input")!;
const samples = document.querySelector<HTMLUListElement>("#query-samples")!;
const ratioNum = document.querySelector<HTMLParagraphElement>("#ratio-num")!;
const ratioCap = document.querySelector<HTMLParagraphElement>("#ratio-cap")!;
const rawStat = document.querySelector<HTMLParagraphElement>("#raw-stat")!;
const compiledStat = document.querySelector<HTMLParagraphElement>("#compiled-stat")!;
const rawList = document.querySelector<HTMLOListElement>("#raw-list")!;
const compiledList = document.querySelector<HTMLOListElement>("#compiled-list")!;
const underlyingList = document.querySelector<HTMLOListElement>("#underlying-list")!;

renderSamples();
runCompile(input.value);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runCompile(input.value.trim());
});

function buildCatalog(config: CompilerConfig): CatalogTool[] {
  return config.servers.flatMap((server) =>
    (server.mockTools ?? []).map((tool) => normalizeTool(server, tool))
  );
}

function renderSamples(): void {
  samples.replaceChildren(
    ...PRESET_QUERIES.map((query) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = query;
      button.title = query;
      button.addEventListener("click", () => {
        input.value = query;
        setActiveSample(query);
        runCompile(query);
      });
      item.append(button);
      return item;
    })
  );
  setActiveSample(input.value);
}

function setActiveSample(query: string): void {
  for (const button of samples.querySelectorAll<HTMLButtonElement>("button")) {
    button.classList.toggle("is-active", button.title === query);
  }
}

function runCompile(query: string): void {
  const q = query || "Find and read the repository README file.";
  input.value = q;
  setActiveSample(q);

  const ranked = selectTools(q, catalog, 5);
  const compiled = compileCatalog(q, catalog, 5);
  const compiledTokens = estimateJsonTokens(
    compiled.facadeTools.map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }))
  );
  const ratio = (rawTokenEstimate / Math.max(compiledTokens, 1)).toFixed(1);
  const topIds = new Set(ranked.map((tool) => tool.id));

  ratioNum.textContent = `${ratio}×`;
  ratioCap.textContent = `est. token surface · ${catalog.length} → ${compiled.facadeTools.length} tools · ${rawTokenEstimate} → ${compiledTokens} tok`;
  rawStat.textContent = `${catalog.length} tools · ${rawTokenEstimate} tok`;
  compiledStat.textContent = `${compiled.facadeTools.length} tools · ${compiledTokens} tok`;

  ratioNum.classList.remove("is-pulse");
  void ratioNum.offsetWidth;
  ratioNum.classList.add("is-pulse");

  rawList.replaceChildren(
    ...catalog.map((tool) => {
      const item = document.createElement("li");
      if (topIds.has(tool.id)) {
        item.classList.add("is-hit");
      }
      item.innerHTML = `<span>${escapeHtml(tool.id)}</span>`;
      return item;
    })
  );

  compiledList.replaceChildren(
    ...compiled.facadeTools.map((tool) => {
      const item = document.createElement("li");
      item.innerHTML = `<span class="name">${escapeHtml(tool.name)}</span><span class="desc">${escapeHtml(tool.description)}</span>`;
      return item;
    })
  );

  const underlying = unique(compiled.tools.flatMap((tool) => tool.underlyingToolIds));
  underlyingList.replaceChildren(
    ...underlying.map((id) => {
      const item = document.createElement("li");
      item.textContent = id;
      return item;
    })
  );
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
