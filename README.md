# toolc

**Compile fat MCP tool catalogs into a 3-tool surface.**

`toolc` turns large MCP/API tool catalogs into a progressive interface language models can actually use:

- `search_tools`
- `describe_tool`
- `call_tool`

The model no longer swallows dozens of schemas up front. It discovers tools on demand, expands only what it needs, and calls through a compiled facade.

## Before / After

| Mode | Tools exposed | Token estimate | Hit rate |
| --- | --- | --- | --- |
| Raw | 42 | 2174 | 8/8 |
| Compiled | 3 meta-tools | 198 | 8/8 |

**11.0x compression** on the example catalog, with clean top-k selection and no sibling-tool noise.

```bash
npm install
npm run benchmark
```

## Why

Modern agent stacks have a tool-surface problem:

- Too many tools
- Too much schema
- Too much sibling-tool confusion
- Too much context wasted before the task starts

Raw MCP catalogs are fine with a handful of tools. They get expensive and noisy with dozens of servers.

`toolc` treats this as a **compiler problem**, not a prompt problem.

## What It Does

1. **Collect** tools from mocks or live MCP servers (`stdio` / `http` / `sse`)
2. **Select** task-relevant tools with domain + action ranking
3. **Rewrite** descriptions to reduce ambiguity
4. **Consolidate** near-duplicates into families
5. **Facade** the catalog as `search_tools` / `describe_tool` / `call_tool`
6. **Serve** over MCP stdio for Cursor and other hosts
7. **Benchmark** raw vs compiled token cost and hit rate

## Quick Start

```bash
npm install
npm run benchmark
npm run serve
```

Compile one query:

```bash
npx tsx src/cli.ts compile --config examples/config.example.json --query "Find and read the repository README file."
```

Live upstream collect + call:

```bash
npm run collect:live
npm run serve:live
```

## Use With Cursor

Merge into `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "toolc": {
      "command": "npx",
      "args": [
        "tsx",
        "N:/NoteGlass/src/cli.ts",
        "serve",
        "--config",
        "N:/NoteGlass/examples/config.example.json"
      ]
    }
  }
}
```

Or use the checked-in template at `examples/mcp.cursor.json` and point `cwd` at this repo.

The host only sees three tools. Under the hood, `toolc` searches, expands, and dispatches into the compiled catalog.

## CLI

```bash
toolc collect   --config <path> [--live]
toolc compile   --config <path> --query <text> [--limit <n>] [--live]
toolc serve     --config <path> [--query <seed>] [--demo <query>] [--jsonl] [--live]
toolc benchmark --config <path> --tasks <path> [--limit <n>] [--live]
```

Notes:

- servers with `mockTools` stay offline-friendly by default
- `--live` collects from real MCP servers and forwards `call_tool`
- `serve` defaults to MCP stdio
- `--demo` prints a one-shot search → describe → call walkthrough
- `--jsonl` speaks newline-delimited JSON for local debugging

## Not Another Router

`toolc` is not just:

- semantic tool search
- lazy loading
- dynamic MCP discovery

Those stop at retrieval.

`toolc` compiles the interface itself:

- rewrites descriptions
- merges duplicate families
- emits facade tools
- measures the before/after tradeoff

## Who This Is For

- MCP-heavy agent builders
- framework authors
- local-model hackers
- teams whose tool catalogs grow faster than their context windows

## When Not To Use It

Skip `toolc` if:

- your agent has only a few tools
- tool definitions are already tiny
- your provider's built-in tool search is good enough

## Project Layout

```text
src/
  catalog/     collect + normalize tools
  compile/     select → rewrite → consolidate → facade
  runtime/     MCP server, search/describe/call, upstream pool
  benchmark/   raw vs compiled reports
examples/      mock catalog, live echo upstream, Cursor config
bench/tasks/   example benchmark suite
tests/         unit + live integration tests
.github/       CI
```

## Status

MVP is working end-to-end:

- collect from mocks or live MCP
- compile with clean selection
- serve three meta-tools over MCP stdio
- forward live `call_tool` to upstream servers
- publishable benchmark: **42 → 3 tools, 11.0x, 8/8**

## License

MIT
