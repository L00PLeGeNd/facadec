# facadec

[中文说明](README.zh-CN.md) · Gitee: [loopisme/facadec](https://gitee.com/loopisme/facadec)

[![CI](https://github.com/L00PLeGeNd/facadec/actions/workflows/ci.yml/badge.svg)](https://github.com/L00PLeGeNd/facadec/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/facadec.svg)](https://www.npmjs.com/package/facadec)
[![Playground](https://img.shields.io/badge/playground-live-0f766e)](https://l00plegend.github.io/facadec/)
[![MCP Registry](https://img.shields.io/badge/MCP-Registry-111827)](https://registry.modelcontextprotocol.io/)
[![Glama](https://glama.ai/mcp/servers/L00PLeGeNd/facadec/badges/score.svg)](https://glama.ai/mcp/servers/L00PLeGeNd/facadec)

**Facade Compiler for MCP**

Turn a fat MCP tool catalog into three host-facing tools:

`search_tools` · `describe_tool` · `call_tool`

[Live playground](https://l00plegend.github.io/facadec/) · [npm](https://www.npmjs.com/package/facadec) · [Tester feedback](FEEDBACK.md) · [Security](SECURITY.md)

![facadec playground](assets/playground.jpg)

<video src="assets/demo.mp4" controls width="880" muted playsinline preload="metadata">
  <a href="assets/demo.mp4">Watch the real-MCP onboarding demo</a>
</video>

<p align="center"><sub>Official upstreams: filesystem + memory + everything → host still sees 3 tools</sub></p>

---

## Why it exists

MCP makes wiring servers easy. It also dumps every tool schema into the prompt.

| Pain | What happens |
| --- | --- |
| Token bloat | Dozens of schemas before the task starts |
| Sibling confusion | `search_issues` vs `search_code` vs `search_docs` |
| Fragile selection | Demos pass; real catalogs miss |

facadec treats that as a **compiler + runtime** problem: shrink what the model sees, keep upstream tools reachable, measure the cost.

---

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

### Local playground (this web page)

```bash
npm install
npm run web:dev
```

Opens `http://127.0.0.1:5173/`.  
Production-style preview: `npm run web:build && npm run web:preview`.

---

## 60-second Cursor path

1. `npm i -g facadec`
2. Copy [`examples/mcp.cursor.npm.json`](examples/mcp.cursor.npm.json) (or [`mcp.cursor.real.json`](examples/mcp.cursor.real.json) for official multi-server)
3. Fix the absolute config path
4. Restart MCP → host lists **exactly three** tools
5. Ask the agent to search, describe, then call

Handshake without the Cursor UI:

```bash
npm run verify:cursor
```

---

## Measured compare

Synthetic **220 tools** · **12 tasks** · **3 runs** · tokenizer `gpt-tokenizer/cl100k_base`

Full-path tokens = exposure + discovery + describe + call.

| Arm | Hit | Tokens (mean) | Exec success |
| --- | ---: | ---: | ---: |
| Raw MCP | 100% | ~13 411 | 100% |
| Lazy loading | 100% | ~404 | 100% |
| facadec rules | 100% | ~649 | 100% |
| facadec hybrid | 100% | ~711 | 100% |

```bash
npm run benchmark:compare
```

Report: [`bench/results/comparison-latest.md`](bench/results/comparison-latest.md)

---

## How it works

```text
upstream MCP / mocks
        │
        ▼
    collect → catalog
        │
        ▼
normalize → validate → analyze → select
  → rewrite → dedupe → consolidate → generate
        │
        ▼
search_tools / describe_tool / call_tool
        │
        ▼
  Cursor / any MCP host
```

Default retrieval is **hybrid** (BM25 recall + rules/schema rerank). Runtime keeps per-search surfaces, schema validation, timeouts, and permission gates.

---

## Examples

| Mode | Command |
| --- | --- |
| Offline mock | `npm run serve` |
| Live echo | `npm run serve:live` |
| Echo + notes | `npm run serve:multi` |
| Real official MCPs | `npm run collect:real` then `npm run serve:real` |

Real config wires `@modelcontextprotocol/server-filesystem`, `server-memory`, and `server-everything` behind one facade. Details: [`examples/README.md`](examples/README.md).

---

## CLI

```bash
facadec collect        --config <path> [--live]
facadec compile        --config <path> --query <text> [--limit <n>] [--live]
facadec serve          --config <path> [--demo <query>] [--jsonl] [--live]
facadec benchmark      --config <path> --tasks <path>
facadec compare        (--config … --tasks … | --synthetic [n]) [--runs <n>] [--out <path>]
facadec retrieve-eval  [--tools <n>]
```

---

## Not another router

Routers stop at retrieval. facadec also:

- rewrites and dedupes tools
- emits a stable three-tool facade
- validates calls and gates dangerous names
- publishes raw / lazy / facade cost compares

If you only have a handful of tiny tools, skip it. If the catalog is growing faster than the context window, this is the layer.

---

## Looking for testers

Need **5–10** install → wire → real-task reports.

- Issue: [Looking for 10 early testers](https://github.com/L00PLeGeNd/facadec/issues/1)
- Form: [`FEEDBACK.md`](FEEDBACK.md)
- Outreach copy: [`OUTREACH.md`](OUTREACH.md)

---

## Status

**0.2.0** — prove discovery, execution, and evaluation. Not an agent framework.

MIT · [Changelog](CHANGELOG.md) · [Compatibility](COMPATIBILITY.md) · [Security](SECURITY.md)
