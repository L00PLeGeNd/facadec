# Changelog

## 0.2.0

### Reliability

- Per-search compiled surfaces with stable `stableId` + surface-scoped ids
- Upstream connection Promise dedupe, connect timeout, graceful close
- Schema validation on `call_tool`
- Session TTL/capacity, call timeout/retry, permission gates (dangerous tools denied by default)

### Retrieval

- Hybrid select: BM25 recall → rules + schema rerank
- Strategies: `rules` / `bm25` / `hybrid`
- Synthetic 200+ tool catalog + retrieval metrics (hit / MRR / P@K / wrong top-1)

### Compiler

- Pass pipeline: normalize → validate → analyze → select → rewrite → deduplicate → consolidate → generate
- Duplicate merge across equivalent tools
- `passTrace` / diagnostics on compiled surfaces

### Benchmarks

- Real tokenizer via `gpt-tokenizer` (not char/4)
- Four-arm compare: raw / lazy / facadec_rules / facadec_hybrid
- Full-path token cost + latency mean/stdev
- `facadec compare` and `npm run benchmark:compare`

### Product

- Multi-server live example (`echo` + `notes`)
- SECURITY.md, COMPATIBILITY.md, FEEDBACK.md
- Clearer README metrics (measured vs demo suite)
