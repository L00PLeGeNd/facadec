# Security Policy

## What facadec is

`facadec` is an MCP facade: it discovers upstream tools, exposes three meta-tools to the host, and can forward `call_tool` to real upstream servers.

Tool calling is a **security boundary**. Do not treat the model as the only validator of arguments or intent.

## Built-in controls

- **Argument validation** against the underlying tool `inputSchema` before dispatch
- **Dangerous tool names** (`delete_*`, `remove_*`, `drop_*`, …) blocked by default unless `allowDangerous` is enabled in the runtime permission policy
- **Server allow/deny lists** via the permission policy
- **Upstream connect timeout** and call timeout/retry on the dispatch path
- **Surface isolation** so concurrent searches do not overwrite each other’s compiled results

## Reporting a vulnerability

Please open a private GitHub security advisory on [L00PLeGeNd/facadec](https://github.com/L00PLeGeNd/facadec) or email the maintainer listed on the npm package.

Include:

1. facadec version
2. MCP host / client
3. Steps to reproduce
4. Impact (data access, unintended tool execution, sandbox escape, etc.)

## Hardening recommendations

1. Prefer allowlisting upstream server ids in production.
2. Keep `allowDangerous` off unless the agent is fully sandboxed.
3. Do not point live upstreams at privileged production systems from a shared agent host.
4. Review compiled `search_tools` results before approving high-impact `call_tool` flows when a human is in the loop.
5. Run `npm run audit` before publishing or deploying (production deps, critical severity).

## Known dependency notes

- `zod@3` is required by the current MCP SDK stack. Advisory GHSA-mrhx (memory exhaustion on oversized constrained collections) is mitigated in practice because facadec validates caller-supplied tool arguments against upstream MCP schemas, not unbounded untrusted Zod codecs. Revisit when the SDK moves to Zod 4.

## Supported versions

Security fixes target the latest published npm release on the `0.x` line.
