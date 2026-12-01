# facadec comparison benchmark

## Experiment setup

- Tokenizer: `gpt-tokenizer/cl100k_base` (measured, not char/4 estimate)
- Catalog size: 220
- Tasks: 12
- K: 5
- Runs: 3 (mean ± stdev below)
- Arms: raw MCP · lazy loading · facadec rules (baseline) · facadec hybrid (enhanced)

## Summary

| Arm | Hit rate | MRR | P@K | Wrong top-1 | Tokens (full path) | Latency ms | Exec success |
| --- | --- | --- | --- | --- | --- | --- | --- |
| raw | 100% ± 0 | 1 ± 0 | 0.408 ± 0.284 | 0% ± 0 | 13411 ± 8.9 | 2.28 ± 2.28 | 100% ± 0 |
| lazy | 100% ± 0 | 1 ± 0 | 0.408 ± 0.284 | 0% ± 0 | 404 ± 164.6 | 1.12 ± 0.31 | 100% ± 0 |
| facadec_rules | 100% ± 0 | 1 ± 0 | 0.586 ± 0.267 | 0% ± 0 | 648.7 ± 52.5 | 3.09 ± 1.13 | 100% ± 0 |
| facadec_hybrid | 100% ± 0 | 1 ± 0 | 0.408 ± 0.284 | 0% ± 0 | 711.2 ± 71.4 | 2.12 ± 0.39 | 100% ± 0 |

## Notes

- Token totals include exposure + discovery + describe + call for a full tool-use path.
- Raw exposes the entire catalog every turn; lazy pays for on-demand schema loads; facadec pays for search/describe/call over three meta-tools.
- Retrieval accuracy uses the same task expectations across arms; selection strategy differs per arm as listed in meta.

