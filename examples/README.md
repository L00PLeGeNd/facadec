# Examples

## Offline mock catalog

```bash
facadec serve --config examples/config.example.json --demo "Find and read the repository README file."
```

Host always sees `search_tools` / `describe_tool` / `call_tool`. Upstream tools come from `mockTools` in the config.

## Live single upstream (echo)

```bash
facadec collect --config examples/config.live.example.json --live
facadec serve --config examples/config.live.example.json --live --demo "echo a message back to the caller"
```

## Live multi-server (echo + notes)

```bash
facadec collect --config examples/config.multi.live.example.json --live
facadec serve --config examples/config.multi.live.example.json --live --demo "list notes in the notes store"
```

Try follow-up queries after search:

- `echo a message back to the caller`
- `add two numbers`
- `read the welcome note`

## Cursor wiring

| File | Use when |
| --- | --- |
| [`mcp.cursor.json`](mcp.cursor.json) | Running from a git clone with `npx tsx` |
| [`mcp.cursor.npm.json`](mcp.cursor.npm.json) | After `npm i -g facadec` |

Replace `/absolute/path/to/facadec` with your real path.

## Real MCP servers (non-demo)

Uses official packages via `npx` (filesystem + memory + everything):

```bash
npm run collect:real
npm run serve:real
```

Cursor template: [`mcp.cursor.real.json`](mcp.cursor.real.json).  
Filesystem MCP is scoped to `.facadec-sandbox/` (gitignored).

## Smoke check

```bash
npm run verify:cursor
npm run quickstart
```

