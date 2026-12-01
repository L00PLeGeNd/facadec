/** Lightweight token estimate for the browser playground (not gpt-tokenizer). */
export function estimateJsonTokens(value: unknown): number {
  return Math.ceil(JSON.stringify(value).length / 4);
}
