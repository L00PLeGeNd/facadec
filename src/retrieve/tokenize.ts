const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "about",
  "by",
  "for",
  "from",
  "in",
  "into",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
  "your",
  "our",
  "this",
  "that",
  "next",
  "mentions",
  "mentioning"
]);

export function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .map((term) => stem(term.trim()))
    .filter((term) => term.length > 1 && !STOP_WORDS.has(term));
}

export function stem(term: string): string {
  if (term.length <= 3) {
    return term;
  }

  if (term.endsWith("ies") && term.length > 4) {
    return `${term.slice(0, -3)}y`;
  }

  if (term.endsWith("s") && !term.endsWith("ss") && term.length > 3) {
    return term.slice(0, -1);
  }

  return term;
}

export function isStopWord(term: string): boolean {
  return STOP_WORDS.has(term);
}
