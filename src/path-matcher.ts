import { parseDateFromName } from "./date-parser";
import type {
  ChronoSortSettings,
  DateGranularity,
  EffectiveFolderConfig,
  FolderRule,
  LocaleIndex,
  VaultItem,
} from "./types";

const DATE_TOKEN_GRANULARITY: ReadonlyMap<string, DateGranularity> = new Map([
  ["YYYY", "year"],
  ["YY", "year"],
  ["YEAR", "year"],
  ["Q", "quarter"],
  ["QO", "quarter"],
  ["QUARTER", "quarter"],
  ["YYYY-Q", "quarter"],
  ["YYYY-QO", "quarter"],
  ["MMMM", "month"],
  ["MMM", "month"],
  ["MM", "month"],
  ["M", "month"],
  ["MONTH", "month"],
  ["YYYY-MM", "month"],
  ["W", "week"],
  ["WW", "week"],
  ["WEEK", "week"],
  ["YYYY-W", "week"],
  ["YYYY-WW", "week"],
  ["YYYY-WWW", "week"],
  ["GGGG-W", "week"],
  ["GGGG-WW", "week"],
  ["YYYY-MM-DD", "day"],
  ["YYYY.MM.DD", "day"],
  ["YYYY_MM_DD", "day"],
  ["YYYYMMDD", "day"],
  ["DATE", "day"],
  ["DAY", "day"],
]);

const SCORE_LITERAL = 3;
const SCORE_DATE_TOKEN = 2;
const SCORE_WILDCARD = 1;

const TIER_EXACT = 3;
const TIER_RECURSIVE = 2;
const TIER_CHILD_TOKEN = 1;

export function normalizePath(rawPath: string): string {
  const trimmed = rawPath.trim().replace(/\\/gu, "/").replace(/\/+/gu, "/");
  const stripped = trimmed.replace(/^\/+|\/+$/gu, "");
  return stripped;
}

export function splitPathSegments(normalizedPath: string): string[] {
  if (normalizedPath.length === 0) {
    return [];
  }
  return normalizedPath.split("/");
}

function parseDateTokenGranularity(patternSegment: string): DateGranularity | null {
  if (!(patternSegment.startsWith("[") && patternSegment.endsWith("]"))) {
    return null;
  }
  const inner = patternSegment.slice(1, -1).trim().toUpperCase();
  return DATE_TOKEN_GRANULARITY.get(inner) ?? null;
}

function matchesDateTokenSegment(
  segment: string,
  granularity: DateGranularity,
  localeIndex: LocaleIndex,
  isFolder: boolean,
): boolean {
  const parsed = parseDateFromName(segment, { localeIndex, isFolder });
  if (parsed !== null && parsed.granularity === granularity) {
    return true;
  }
  if (granularity === "month" && /^(?:0?[1-9]|1[0-2])$/u.test(segment.trim())) {
    return true;
  }
  return false;
}

function matchSegment(
  patternSegment: string,
  targetSegment: string,
  localeIndex: LocaleIndex,
  isFolder: boolean,
): number {
  if (patternSegment === "*") {
    return SCORE_WILDCARD;
  }

  const tokenGranularity = parseDateTokenGranularity(patternSegment);
  if (tokenGranularity !== null) {
    return matchesDateTokenSegment(targetSegment, tokenGranularity, localeIndex, isFolder)
      ? SCORE_DATE_TOKEN
      : -1;
  }

  return patternSegment.toLowerCase() === targetSegment.toLowerCase() ? SCORE_LITERAL : -1;
}

interface ParsedRulePattern {
  segments: string[];
  hasRecursiveSuffix: boolean;
}

function parseRulePattern(rawPattern: string): ParsedRulePattern {
  const normalized = normalizePath(rawPattern);
  const rawSegments = splitPathSegments(normalized);
  let hasRecursiveSuffix = false;

  while (rawSegments.length > 0) {
    const last = rawSegments[rawSegments.length - 1];
    if (last === "**" || last === "...") {
      hasRecursiveSuffix = true;
      rawSegments.pop();
    } else {
      break;
    }
  }

  return {
    segments: rawSegments,
    hasRecursiveSuffix,
  };
}

function matchPrefixSegments(
  patternSegments: readonly string[],
  folderSegments: readonly string[],
  localeIndex: LocaleIndex,
): number {
  let score = 0;
  for (const [index, patternSegment] of patternSegments.entries()) {
    const folderSegment = folderSegments[index];
    if (folderSegment === undefined) {
      return -1;
    }
    const segmentScore = matchSegment(patternSegment, folderSegment, localeIndex, true);
    if (segmentScore < 0) {
      return -1;
    }
    score += segmentScore;
  }
  return score;
}

interface MatchCandidate {
  tier: number;
  score: number;
  rule: FolderRule;
}

function evaluateRootMatch(
  rule: FolderRule,
  folderSegments: readonly string[],
  isRecursive: boolean,
): MatchCandidate | null {
  if (folderSegments.length === 0) {
    return { tier: TIER_EXACT, score: 0, rule };
  }
  if (isRecursive) {
    return { tier: TIER_RECURSIVE, score: 0, rule };
  }
  return null;
}

function evaluateChildTokenMatch(
  rule: FolderRule,
  patternSegments: readonly string[],
  folderSegments: readonly string[],
  children: readonly VaultItem[],
  localeIndex: LocaleIndex,
): MatchCandidate | null {
  const [lastPatternSegment] = patternSegments.slice(-1);
  const lastGranularity = parseDateTokenGranularity(lastPatternSegment as string);
  if (lastGranularity === null) {
    return null;
  }
  const prefixSegments = patternSegments.slice(0, -1);
  const score = matchPrefixSegments(prefixSegments, folderSegments, localeIndex);
  if (score < 0) {
    return null;
  }
  const hasMatchingChild = children.some((child) =>
    matchesDateTokenSegment(child.name, lastGranularity, localeIndex, child.isFolder),
  );
  return hasMatchingChild
    ? { tier: TIER_CHILD_TOKEN, score: score + SCORE_DATE_TOKEN, rule }
    : null;
}

function evaluateRule(
  rule: FolderRule,
  folderSegments: readonly string[],
  children: readonly VaultItem[],
  localeIndex: LocaleIndex,
): MatchCandidate | null {
  if (!rule.enabled || rule.pattern.trim().length === 0) {
    return null;
  }

  const { segments: patternSegments, hasRecursiveSuffix } = parseRulePattern(rule.pattern);
  const isRecursive = rule.recursive || hasRecursiveSuffix;

  if (patternSegments.length === 0) {
    return evaluateRootMatch(rule, folderSegments, isRecursive);
  }

  const prefixScore = matchPrefixSegments(patternSegments, folderSegments, localeIndex);
  if (prefixScore >= 0) {
    if (folderSegments.length === patternSegments.length) {
      return { tier: TIER_EXACT, score: prefixScore, rule };
    }
    return isRecursive ? { tier: TIER_RECURSIVE, score: prefixScore, rule } : null;
  }

  if (folderSegments.length === patternSegments.length - 1) {
    return evaluateChildTokenMatch(rule, patternSegments, folderSegments, children, localeIndex);
  }

  return null;
}

function isBetterCandidate(candidate: MatchCandidate, currentBest: MatchCandidate | null): boolean {
  if (currentBest === null) {
    return true;
  }
  if (candidate.tier !== currentBest.tier) {
    return candidate.tier > currentBest.tier;
  }
  // Equal score breaks in favor of later rule (CSS cascade semantics).
  return candidate.score >= currentBest.score;
}

export function resolveFolderConfig(
  parentPath: string,
  children: readonly VaultItem[],
  settings: ChronoSortSettings,
  localeIndex: LocaleIndex,
): EffectiveFolderConfig | null {
  if (settings.includeFolders.length === 0) {
    return {
      order: settings.defaultOrder,
      periodNotePlacement: settings.periodNotePlacement,
    };
  }

  const normalizedParent = normalizePath(parentPath);
  const folderSegments = splitPathSegments(normalizedParent);

  let best: MatchCandidate | null = null;
  for (const rule of settings.includeFolders) {
    const candidate = evaluateRule(rule, folderSegments, children, localeIndex);
    if (candidate !== null && isBetterCandidate(candidate, best)) {
      best = candidate;
    }
  }

  if (best === null) {
    return null;
  }

  return {
    order: best.rule.order === "default" ? settings.defaultOrder : best.rule.order,
    periodNotePlacement:
      best.rule.periodNotePlacement === "default"
        ? settings.periodNotePlacement
        : best.rule.periodNotePlacement,
  };
}
