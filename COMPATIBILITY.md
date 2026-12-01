# Compatibility

| Component | Requirement |
| --- | --- |
| Node.js | `>= 20` |
| Package type | ESM (`"type": "module"`) |
| MCP SDK | `@modelcontextprotocol/sdk` `^1.32` |
| Host protocol | MCP stdio (`tools/list`, `tools/call`) |
| Tokenizer (benchmarks) | `gpt-tokenizer` cl100k_base-compatible |

## Host notes

- Cursor / Claude Desktop style MCP configs should invoke `facadec serve --config …`
- `--live` requires upstream `command`/`args` or `url` that the process can spawn or reach
- Mock demos work offline via `mockTools` and do not require network

## Versioning

`0.x` may include breaking changes while the facade surface (`search_tools` / `describe_tool` / `call_tool`) stays stable. Check `CHANGELOG.md` before upgrading.
