# facadec

[![CI](https://github.com/L00PLeGeNd/facadec/actions/workflows/ci.yml/badge.svg)](https://github.com/L00PLeGeNd/facadec/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/facadec.svg)](https://www.npmjs.com/package/facadec)
[![Playground](https://img.shields.io/badge/playground-live-0f766e)](https://l00plegend.github.io/facadec/)
[![MCP Registry](https://img.shields.io/badge/MCP-Registry-111827)](https://registry.modelcontextprotocol.io/)
[![L00PLeGeNd/facadec MCP server](https://glama.ai/mcp/servers/L00PLeGeNd/facadec/badges/score.svg)](https://glama.ai/mcp/servers/L00PLeGeNd/facadec)

**Facade Compiler for MCP** — compile a fat tool catalog into three tools an agent can actually afford to see.

`search_tools` · `describe_tool` · `call_tool`

**[Live playground](https://l00plegend.github.io/facadec/)** · [Verify in Cursor](#verify-in-cursor) · [Security](SECURITY.md) · [Feedback](FEEDBACK.md)

![facadec playground](assets/playground.jpg)

<video src="assets/demo.mp4" controls width="880" autoplay muted loop playsinline>
  <a href="assets/demo.mp4">Watch the continuous terminal demo (mp4)</a>
</video>

## Install

```bash
npm i -g facadec
facadec --help
```

From source:

```bash
git clone https://github.com/L00PLeGeNd/facadec.git
cd facadec
npm install
npm run build
npm run quickstart
```

## 60-second Cursor path

1. Install globally or clone the repo.
2. Copy [`examples/mcp.cursor.npm.json`](examples/mcp.cursor.npm.json) (global) or [`examples/mcp.cursor.json`](examples/mcp.cursor.json) (clone).
3. Replace the absolute config path / `cwd`.
4. Restart MCP in Cursor and confirm the host lists exactly three tools.
5. Ask the agent to search for a file/read task, then call through the facade.

Prove the handshake without Cursor UI:

```bash
npm run verify:cursor
```

## The pitch

Modern agents keep wiring more MCP servers. Each server dumps more schemas into the prompt. Past a handful of tools the model pays for token bloat, sibling-tool confusion, and brittle selection.

`facadec` treats that as a **compiler + runtime** problem:

- discover tools without exposing the whole catalog
- validate arguments and gate dangerous calls
- measure raw vs lazy vs facade cost with a real tokenizer

## Measured comparison (reproducible)

Synthetic catalog **220 tools**, **12 tasks**, **3 runs**, tokenizer `gpt-tokenizer/cl100k_base`.

| Arm | Hit rate | Full-path tokens (mean) | Exec success |
| --- | --- | --- | --- |
| Raw MCP | 100% | ~13411 | 100% |
| Lazy loading | 100% | ~404 | 100% |
| facadec rules | 100% | ~649 | 100% |
| facadec hybrid | 100% | ~711 | 100% |

Full-path tokens = exposure + discovery + describe + call. Reproduce:

```bash
npm run benchmark:compare
```

Latest checked-in report: [`bench/results/comparison-latest.md`](bench/results/comparison-latest.md).

### Demo-suite snapshot (example config)

Offline mock catalog in `examples/config.example.json` + `bench/tasks/example-tasks.json` (smaller illustrative suite):

```bash
npm run benchmark
```

Numbers from that command are **measured with gpt-tokenizer**, not char/4 estimates. Treat README tables that cite older “2174 → 198” figures as historical demo narrative unless you re-run locally.

## Architecture

```text
 upstream MCP / mocks
         │
         ▼
     collect ──► canonical catalog
         │
         ▼
 normalize → validate → analyze → select
   → rewrite → deduplicate → consolidate → generate
         │
         ▼
 search_tools / describe_tool / call_tool
         │
         ▼
   Cursor / any MCP host
```

Default retrieval is **hybrid** (BM25 recall + rules/schema rerank). Runtime keeps per-search surfaces, schema checks, timeouts, and permission gates.

## Examples

See [`examples/README.md`](examples/README.md).

```bash
# offline mock facade
npm run serve

# live echo upstream
npm run serve:live

# live multi-server (echo + notes)
npm run serve:multi

# real official MCPs: filesystem + memory + everything
npm run collect:real
npm run serve:real
```

Public tester ask + copy/paste posts: [`OUTREACH.md`](OUTREACH.md) · feedback form: [`FEEDBACK.md`](FEEDBACK.md).

## CLI

```bash
facadec collect        --config <path> [--live]
facadec compile        --config <path> --query <text> [--limit <n>] [--live]
facadec serve          --config <path> [--query <seed>] [--demo <query>] [--jsonl] [--live]
facadec benchmark      --config <path> --tasks <path> [--limit <n>] [--live]
facadec compare        (--config <path> --tasks <path> | --synthetic [n]) [--runs <n>] [--out <path>] [--json]
facadec retrieve-eval  [--tools <n>] [--limit <k>]
```

## Not another router

Routers and lazy loaders stop at retrieval. `facadec` compiles the interface, runs a tool runtime, and publishes comparable costs. If your agent only has a few tiny tools, skip it. If the catalog grows faster than the context window, this is the layer.

## Tester call

If you install and wire this into a real agent host, please file feedback with [`FEEDBACK.md`](FEEDBACK.md). Five to ten honest install→task reports matter more than stars.

## Status

`0.2.0` focuses on proving the core loop—reliable discovery, execution, and evaluation—not expanding into a full agent framework.

## License

MIT · [Security policy](SECURITY.md) · [Compatibility](COMPATIBILITY.md) · [Changelog](CHANGELOG.md)
