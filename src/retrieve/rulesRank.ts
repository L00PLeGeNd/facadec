import {
  ACTION_HINTS,
  DOMAIN_HINTS,
  GENERIC_ACTIONS,
  RELATED_ACTIONS,
  WEAK_ENTITIES,
  inferQueryIntent,
  inferToolActions,
  type QueryIntent
} from "./intent.js";
import { extractSchemaTerms, schemaOverlapScore } from "./schemaSignals.js";
import { tokenize } from "./tokenize.js";

import type { CatalogTool, RankedTool } from "../types.js";

export interface ActionMatch {
  nameBonus: number;
  intentBonus: number;
  exactFamily: boolean;
  onlyGeneric: boolean;
}

export function rankToolsRules(
  query: string,
  catalog: CatalogTool[],
  options: { schemaAware?: boolean } = {}
): RankedTool[] {
  const schemaAware = options.schemaAware ?? true;
  const queryIntent = inferQueryIntent(query);
  const queryTerms = queryIntent.terms;

  return catalog.map((tool) => rankTool(queryTerms, queryIntent, tool, schemaAware));
}

function rankTool(
  queryTerms: string[],
  queryIntent: QueryIntent,
  tool: CatalogTool,
  schemaAware: boolean
): RankedTool {
  const nameTerms = tokenize(tool.name);
  const descriptionTerms = tokenize(tool.description);
  const serverTerms = tokenize(tool.serverId);
  const toolActions = inferToolActions(tool.name, tool.description);
  const domainScore = scoreDomainMatch(queryIntent, tool.serverId, nameTerms, descriptionTerms);
  const actionScore = scoreActionMatch(queryIntent, toolActions, nameTerms, domainScore > 0);
  const schemaScore = schemaAware
    ? schemaOverlapScore(queryTerms, extractSchemaTerms(tool.inputSchema), 3)
    : 0;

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

  let score = nameScore + descriptionScore + serverScore + actionScore.intentBonus + schemaScore;

  if (domainScore === 0 && actionScore.nameBonus === 0 && actionScore.intentBonus === 0) {
    if (schemaScore > 0) {
      // Keep schema-aware hits even without a known domain/action family.
      score = Math.max(schemaScore, Math.floor(score * 0.5));
    } else {
      const distinctiveTerms = [...nameTerms, ...descriptionTerms].filter(
        (term) => !WEAK_ENTITIES.has(term)
      );
      const distinctive = distinctiveOverlapScore(queryTerms, distinctiveTerms, 1);
      score = distinctive === 0 ? 0 : Math.floor(score * 0.5);
    }
  } else if (domainScore === 0 && actionScore.onlyGeneric && score > 0 && schemaScore === 0) {
    score = 0;
  }

  if (domainScore > 0 && actionScore.exactFamily) {
    score += 6;
  }

  score = applySiblingActionPenalty(score, queryIntent, tool.name, toolActions, domainScore);

  if (score > 0 && queryIntent.domains.size > 0 && !queryIntent.domains.has(tool.serverId)) {
    score = 0;
  }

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

  score += overlapScore(
    queryIntent.terms,
    [...nameTerms, ...descriptionTerms].filter((term) => hints.includes(term)),
    2
  );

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
    if (GENERIC_ACTIONS.has(term)) {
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
