import { encode } from "gpt-tokenizer";

/** Count tokens with the cl100k_base-compatible encoder from gpt-tokenizer. */
export function countTokens(value: string): number {
  if (!value) {
    return 0;
  }
  return encode(value).length;
}

export function countJsonTokens(value: unknown): number {
  return countTokens(JSON.stringify(value));
}

export const TOKENIZER_NAME = "gpt-tokenizer/cl100k_base";
