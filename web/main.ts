import exampleConfig from "../examples/config.example.json";
import exampleTasks from "../bench/tasks/example-tasks.json";
import { normalizeTool } from "../src/catalog/normalizeTool.js";
import { compileCatalog } from "../src/compile/compileCatalog.js";
import { selectTools } from "../src/compile/passes/select.js";
import {
  estimateCompiledSurfaceTokens,
  estimateRawCatalogTokens
} from "../src/benchmark/tokens.js";
import type { CatalogTool, CompilerConfig } from "../src/types.js";

const PRESET_QUERIES = (exampleTasks as Array<{ query: string }>).slice(0, 4).map((task) => task.query);

const catalog = buildCatalog(exampleConfig as CompilerConfig);
const rawTokenEstimate = estimateRawCatalogTokens(catalog);

const form = document.querySelector<HTMLFormElement>("#compile-form")!;
const input = document.querySelector<HTMLInputElement>("#query-input")!;
const chips = document.querySelector<HTMLDivElement>("#query-chips")!;
const metrics = document.querySelector<HTMLDivElement>("#metrics")!;
const rawStat = document.querySelector<HTMLParagraphElement>("#raw-stat")!;
const compiledStat = document.querySelector<HTMLParagraphElement>("#compiled-stat")!;
const rawList = document.querySelector<HTMLOListElement>("#raw-list")!;
const compiledList = document.querySelector<HTMLOListElement>("#compiled-list")!;
const underlyingList = document.querySelector<HTMLOListElement>("#underlying-list")!;

renderChips();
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

function renderChips(): void {
  chips.replaceChildren(
    ...PRESET_QUERIES.map((query) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.textContent = shorten(query, 42);
      button.title = query;
      button.addEventListener("click", () => {
        input.value = query;
        setActiveChip(query);
        runCompile(query);
      });
      return button;
    })
  );
  setActiveChip(input.value);
}

function setActiveChip(query: string): void {
  for (const chip of chips.querySelectorAll<HTMLButtonElement>(".chip")) {
    chip.classList.toggle("is-active", chip.title === query);
  }
}

function runCompile(query: string): void {
  const q = query || "Find and read the repository README file.";
  input.value = q;
  setActiveChip(q);

  const ranked = selectTools(q, catalog, 5);
  const compiled = compileCatalog(q, catalog, 5);
  const compiledTokens = estimateCompiledSurfaceTokens(compiled);
  const ratio = (rawTokenEstimate / Math.max(compiledTokens, 1)).toFixed(1);
  const topIds = new Set(ranked.map((tool) => tool.id));

  metrics.innerHTML = `<span>${catalog.length} → 3 tools</span><span><strong>${ratio}x</strong> fewer tokens</span><span class="ok">facade ready</span>`;
  rawStat.textContent = `${catalog.length} tools · ${rawTokenEstimate} tok`;
  compiledStat.textContent = `${compiled.facadeTools.length} tools · ${compiledTokens} tok`;

  rawList.replaceChildren(
    ...catalog.map((tool) => {
      const item = document.createElement("li");
      if (!topIds.has(tool.id)) {
        item.classList.add("is-dim");
      }
      item.innerHTML = `<span>${escapeHtml(tool.id)}</span><span class="desc">${escapeHtml(tool.description)}</span>`;
      return item;
    })
  );

  compiledList.replaceChildren(
    ...compiled.facadeTools.map((tool) => {
      const item = document.createElement("li");
      item.innerHTML = `<span>${escapeHtml(tool.name)}</span><span class="desc">${escapeHtml(tool.description)}</span>`;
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

  metrics.classList.remove("flash");
  void metrics.offsetWidth;
  metrics.classList.add("flash");
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function shorten(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
