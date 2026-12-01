import { tokenize } from "./tokenize.js";

export const GENERIC_ACTIONS = new Set([
  "find",
  "get",
  "open",
  "list",
  "search",
  "create",
  "read",
  "write",
  "send",
  "update",
  "delete",
  "add"
]);

/** Nouns that are too common to keep a cross-domain tool alive by themselves. */
export const WEAK_ENTITIES = new Set([
  "file",
  "page",
  "text",
  "data",
  "item",
  "name",
  "path",
  "result",
  "content"
]);

export const DOMAIN_HINTS: Record<string, string[]> = {
  filesystem: ["file", "files", "folder", "directory", "readme", "workspace", "path", "dir"],
  github: ["github", "issue", "issues", "pr", "pull", "commit", "repo", "repository"],
  browser: ["browser", "url", "click", "screenshot", "navigate", "scroll", "website"],
  slack: ["slack", "channel", "emoji", "reaction", "dm"],
  calendar: ["calendar", "event", "meeting", "schedule", "attendee", "slot", "free"],
  docs: ["docs", "documentation", "changelog", "api", "reference", "symbol"],
  db: ["sql", "database", "table", "schema", "query"],
  email: ["email", "inbox", "mail", "message"],
  jira: ["jira", "ticket", "jql"],
  linear: ["linear"],
  notes: ["note", "notes", "memo"],
  echo: ["echo", "message"]
};

export const ACTION_HINTS: Record<string, string[]> = {
  read: ["read", "view", "fetch"],
  write: ["write", "save", "edit"],
  list: ["list", "ls", "enumerate"],
  search: ["search", "query", "lookup"],
  create: ["create", "add", "new", "make", "schedule"],
  delete: ["delete", "remove"],
  send: ["send", "post", "notify"],
  navigate: ["navigate", "browse", "goto"],
  update: ["update", "change"],
  upload: ["upload", "attach"],
  extract: ["extract", "scrape"],
  wait: ["wait"],
  scroll: ["scroll"],
  summarize: ["summarize", "summary"],
  find: ["find", "locate"],
  move: ["move", "rename"],
  stat: ["stat", "info"],
  get: ["get"]
};

/** Actions that can reasonably co-exist as near-siblings for the same intent. */
export const RELATED_ACTIONS: Record<string, string[]> = {
  read: ["read", "stat"],
  list: ["list", "search", "stat"],
  search: ["search", "find", "list"],
  find: ["find", "search"],
  write: ["write", "create", "update"],
  create: ["create", "write", "add"],
  send: ["send", "upload"],
  navigate: ["navigate", "click", "wait", "scroll", "extract"]
};

export interface QueryIntent {
  domains: Set<string>;
  actions: Set<string>;
  terms: string[];
}

export function inferQueryIntent(query: string): QueryIntent {
  const queryTerms = tokenize(query);
  const domains = new Set<string>();
  const actions = new Set<string>();

  for (const [domain, hints] of Object.entries(DOMAIN_HINTS)) {
    if (hints.some((hint) => matchesHint(queryTerms, hint))) {
      domains.add(domain);
    }
  }

  for (const [action, hints] of Object.entries(ACTION_HINTS)) {
    if (hints.some((hint) => queryTerms.includes(hint))) {
      actions.add(action);
    }
  }

  const hasBrowserCue =
    queryTerms.includes("browser") ||
    queryTerms.includes("url") ||
    (queryTerms.includes("page") &&
      (queryTerms.includes("open") || queryTerms.includes("navigate") || queryTerms.includes("click")));

  if (hasBrowserCue) {
    domains.add("browser");
    if (queryTerms.includes("open") || queryTerms.includes("navigate") || queryTerms.includes("page")) {
      actions.add("navigate");
    }
  }

  if (queryTerms.includes("issue") || queryTerms.includes("issues")) {
    domains.add("github");
    if (!hasBrowserCue) {
      actions.add("search");
    }
  }

  if (queryTerms.includes("readme") || (queryTerms.includes("file") && queryTerms.includes("read"))) {
    domains.add("filesystem");
    actions.add("read");
    if (!queryTerms.includes("github") && !queryTerms.includes("issue") && !queryTerms.includes("pr")) {
      domains.delete("github");
    }
  }

  return { domains, actions, terms: queryTerms };
}

export function inferToolActions(name: string, description: string): Set<string> {
  const terms = [...tokenize(name), ...tokenize(description)];
  const actions = new Set<string>();

  for (const [action, hints] of Object.entries(ACTION_HINTS)) {
    if (
      hints.some((hint) => terms.includes(hint)) ||
      name.startsWith(`${action}_`) ||
      name.includes(`_${action}`)
    ) {
      actions.add(action);
    }
  }

  for (const action of Object.keys(ACTION_HINTS)) {
    if (name === action || name.startsWith(`${action}_`)) {
      actions.add(action);
    }
  }

  return actions;
}

function matchesHint(queryTerms: string[], hint: string): boolean {
  if (queryTerms.includes(hint)) {
    return true;
  }

  if (hint.length <= 2) {
    return false;
  }

  return queryTerms.some((term) => term.startsWith(hint) && term.length - hint.length <= 2);
}
