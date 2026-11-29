import type { CatalogTool, RankedTool } from "../../types.js";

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

const GENERIC_ACTIONS = new Set([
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
const WEAK_ENTITIES = new Set([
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

const DOMAIN_HINTS: Record<string, string[]> = {
  filesystem: ["file", "files", "folder", "directory", "readme", "workspace", "path", "dir"],
  github: ["github", "issue", "issues", "pr", "pull", "commit", "repo", "repository"],
  browser: ["browser", "url", "click", "screenshot", "navigate", "scroll", "website"],
  slack: ["slack", "channel", "emoji", "reaction", "dm"],
  calendar: ["calendar", "event", "meeting", "schedule", "attendee", "slot", "free"],
  docs: ["docs", "documentation", "changelog", "api", "reference", "symbol"]
};

const ACTION_HINTS: Record<string, string[]> = {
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
const RELATED_ACTIONS: Record<string, string[]> = {
  read: ["read", "stat"],
  list: ["list", "search", "stat"],
  search: ["search", "find", "list"],
  find: ["find", "search"],
  write: ["write", "create", "update"],
  create: ["create", "write", "add"],
  send: ["send", "upload"],
  navigate: ["navigate", "click", "wait", "scroll", "extract"]
};

export function selectTools(query: string, catalog: CatalogTool[], limit = 5): RankedTool[] {
  const queryTerms = tokenize(query);
  const queryIntent = inferQueryIntent(queryTerms);

  return catalog
    .map((tool) => rankTool(queryTerms, queryIntent, tool))
    .filter((tool) => tool.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return left.id.localeCompare(right.id);
    })
    .slice(0, limit);
}

function rankTool(
  queryTerms: string[],
  queryIntent: QueryIntent,
  tool: CatalogTool
): RankedTool {
  const nameTerms = tokenize(tool.name);
  const descriptionTerms = tokenize(tool.description);
  const serverTerms = tokenize(tool.serverId);
  const toolActions = inferToolActions(tool.name, tool.description);
  const domainScore = scoreDomainMatch(queryIntent, tool.serverId, nameTerms, descriptionTerms);
  const actionScore = scoreActionMatch(queryIntent, toolActions, nameTerms, domainScore > 0);

  const nameScore =
    distinctiveOverlapScore(queryTerms, nameTerms, 8) +
    overlapScore(
      queryTerms.filter((term) => GENERIC_ACTIONS.has(term)),
      nameTerms,
      2
    ) +
    prefixOverlapScore(
      queryTerms.filter((term) => !GENERIC_ACTIONS.has(term)),
      nameTerms,
      4
    ) +
    actionScore.nameBonus;
  const descriptionScore =
    overlapScore(
      queryTerms.filter((term) => GENERIC_ACTIONS.has(term)),
      descriptionTerms,
      1
    ) +
    distinctiveOverlapScore(queryTerms, descriptionTerms, 3);
  const serverScore = overlapScore(queryTerms, serverTerms, 5) + domainScore;

  let score = nameScore + descriptionScore + serverScore + actionScore.intentBonus;

  // Drop cross-domain residue that only matched generic verbs / weak nouns.
  if (domainScore === 0 && actionScore.nameBonus === 0 && actionScore.intentBonus === 0) {
    const distinctiveTerms = [...nameTerms, ...descriptionTerms].filter(
      (term) => !WEAK_ENTITIES.has(term)
    );
    const distinctive = distinctiveOverlapScore(queryTerms, distinctiveTerms, 1);
    score = distinctive === 0 ? 0 : Math.floor(score * 0.5);
  } else if (domainScore === 0 && actionScore.onlyGeneric && score > 0) {
    score = 0;
  }

  // Sibling disambiguation: reward tools whose action family matches the query intent.
  if (domainScore > 0 && actionScore.exactFamily) {
    score += 6;
  }

  // Same-server siblings that clearly serve a different action should drop out of top-k.
  score = applySiblingActionPenalty(score, queryIntent, tool.name, toolActions, domainScore);

  // When the query clearly names domain(s), do not keep tools from other servers.
  if (score > 0 && queryIntent.domains.size > 0 && !queryIntent.domains.has(tool.serverId)) {
    score = 0;
  }

  // Explicit browser navigation phrasing should beat adjacent domain nouns like "github issues".
  if (
    queryIntent.domains.has("browser") &&
    queryIntent.actions.has("navigate") &&
    tool.serverId === "browser" &&
    toolActions.has("navigate")
  ) {
    score += 20;
  }

  return {
    ...tool,
    score,
    scoreBreakdown: {
      name: nameScore,
      description: descriptionScore,
      server: serverScore
    }
  };
}

interface QueryIntent {
  domains: Set<string>;
  actions: Set<string>;
  terms: string[];
}

interface ActionMatch {
  nameBonus: number;
  intentBonus: number;
  exactFamily: boolean;
  onlyGeneric: boolean;
}

function inferQueryIntent(queryTerms: string[]): QueryIntent {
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

  // Special-case common phrasing: "open ... in the browser" is navigate, not filesystem open.
  if (hasBrowserCue) {
    domains.add("browser");
    if (queryTerms.includes("open") || queryTerms.includes("navigate") || queryTerms.includes("page")) {
      actions.add("navigate");
    }
  }

  // "open issues" means GitHub issues, unless the user is clearly opening a browser page.
  if (queryTerms.includes("issue") || queryTerms.includes("issues")) {
    domains.add("github");
    if (!hasBrowserCue) {
      actions.add("search");
    }
  }

  // README / repository file reading leans filesystem, not GitHub search.
  if (queryTerms.includes("readme") || (queryTerms.includes("file") && queryTerms.includes("read"))) {
    domains.add("filesystem");
    actions.add("read");
    if (!queryTerms.includes("github") && !queryTerms.includes("issue") && !queryTerms.includes("pr")) {
      domains.delete("github");
    }
  }

  return { domains, actions, terms: queryTerms };
}

function inferToolActions(name: string, description: string): Set<string> {
  const terms = [...tokenize(name), ...tokenize(description)];
  const actions = new Set<string>();

  for (const [action, hints] of Object.entries(ACTION_HINTS)) {
    if (hints.some((hint) => terms.includes(hint)) || name.startsWith(`${action}_`) || name.includes(`_${action}`)) {
      actions.add(action);
    }
  }

  // Map tool name prefixes directly.
  for (const action of Object.keys(ACTION_HINTS)) {
    if (name === action || name.startsWith(`${action}_`)) {
      actions.add(action);
    }
  }

  return actions;
}

function scoreDomainMatch(
  queryIntent: QueryIntent,
  serverId: string,
  nameTerms: string[],
  descriptionTerms: string[]
): number {
  let score = 0;
  const hints = DOMAIN_HINTS[serverId] ?? [];

  if (queryIntent.domains.has(serverId)) {
    score += 12;
  }

  for (const hint of hints) {
    if (queryIntent.terms.includes(hint)) {
      score += 4;
    }
  }

  // Soft entity overlap against name/description for domain vocabulary.
  score += overlapScore(queryIntent.terms, [...nameTerms, ...descriptionTerms].filter((term) => hints.includes(term)), 2);

  return score;
}

function applySiblingActionPenalty(
  score: number,
  queryIntent: QueryIntent,
  toolName: string,
  toolActions: Set<string>,
  domainScore: number
): number {
  if (score <= 0 || domainScore === 0 || queryIntent.actions.size === 0) {
    return score;
  }

  const allowed = expandRelatedActions(queryIntent.actions);
  const primary = primaryActionFromName(toolName);

  // Name prefix is the source of truth for siblings. Description verbs like
  // "Read a GitHub issue" must not keep get_issue alive for a filesystem read task.
  if (primary) {
    return allowed.has(primary) ? score : 0;
  }

  const overlapsAllowed = [...toolActions].some((action) => allowed.has(action));
  return overlapsAllowed ? score : 0;
}

function expandRelatedActions(actions: Set<string>): Set<string> {
  const expanded = new Set<string>(actions);

  for (const action of actions) {
    for (const related of RELATED_ACTIONS[action] ?? [action]) {
      expanded.add(related);
    }
  }

  return expanded;
}

function primaryActionFromName(name: string): string | undefined {
  for (const action of Object.keys(ACTION_HINTS)) {
    if (name === action || name.startsWith(`${action}_`)) {
      return action;
    }
  }

  return undefined;
}

function scoreActionMatch(
  queryIntent: QueryIntent,
  toolActions: Set<string>,
  nameTerms: string[],
  hasDomain: boolean
): ActionMatch {
  let nameBonus = 0;
  let intentBonus = 0;
  let exactFamily = false;
  let weakGenericHit = false;

  for (const action of queryIntent.actions) {
    const inToolActions = toolActions.has(action);
    const inName = nameTerms.includes(action);

    if (!inToolActions && !inName) {
      continue;
    }

    // Generic verbs like "find" must not promote cross-domain tools by themselves.
    if (GENERIC_ACTIONS.has(action) && !hasDomain) {
      weakGenericHit = true;
      continue;
    }

    if (inToolActions) {
      intentBonus += 5;
      exactFamily = true;
    }

    if (inName) {
      nameBonus += 6;
      exactFamily = true;
    }
  }

  const onlyGeneric = weakGenericHit && !exactFamily;

  return { nameBonus, intentBonus, exactFamily, onlyGeneric };
}

function overlapScore(queryTerms: string[], fieldTerms: string[], weight: number): number {
  const fieldSet = new Set(fieldTerms);
  let score = 0;

  for (const term of queryTerms) {
    if (fieldSet.has(term)) {
      score += weight;
    }
  }

  return score;
}

function distinctiveOverlapScore(queryTerms: string[], fieldTerms: string[], weight: number): number {
  const fieldSet = new Set(fieldTerms);
  let score = 0;

  for (const term of queryTerms) {
    if (GENERIC_ACTIONS.has(term) || STOP_WORDS.has(term)) {
      continue;
    }

    if (fieldSet.has(term)) {
      score += weight;
    }
  }

  return score;
}

function prefixOverlapScore(queryTerms: string[], fieldTerms: string[], weight: number): number {
  let score = 0;

  for (const queryTerm of queryTerms) {
    for (const fieldTerm of fieldTerms) {
      if (queryTerm === fieldTerm) {
        continue;
      }

      if (queryTerm.startsWith(fieldTerm) || fieldTerm.startsWith(queryTerm)) {
        score += weight;
        break;
      }
    }
  }

  return score;
}

function matchesHint(queryTerms: string[], hint: string): boolean {
  if (queryTerms.includes(hint)) {
    return true;
  }

  // Avoid short aliases like "pr" matching unrelated words like "project".
  if (hint.length <= 2) {
    return false;
  }

  return queryTerms.some(
    (term) => term.startsWith(hint) && term.length - hint.length <= 2
  );
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .map((term) => stem(term.trim()))
    .filter((term) => term.length > 1 && !STOP_WORDS.has(term));
}

function stem(term: string): string {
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
