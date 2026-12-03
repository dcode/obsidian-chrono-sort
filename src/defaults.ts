import type {
  ChronoSortSettings,
  FolderRule,
  PeriodNotePlacement,
  RulePeriodNotePlacement,
  RuleSortOrder,
  SortOrder,
} from "./types";

export const DEFAULT_SETTINGS: ChronoSortSettings = {
  defaultOrder: "asc",
  periodNotePlacement: "start",
  locale: "auto",
  includeFolders: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSortOrder(value: unknown, fallback: SortOrder): SortOrder {
  if (value === "asc" || value === "desc") {
    return value;
  }
  return fallback;
}

function parseRuleSortOrder(value: unknown): RuleSortOrder {
  if (value === "default" || value === "asc" || value === "desc") {
    return value;
  }
  return "default";
}

function parsePeriodNotePlacement(
  value: unknown,
  fallback: PeriodNotePlacement,
): PeriodNotePlacement {
  if (value === "start" || value === "end") {
    return value;
  }
  return fallback;
}

function parseRulePeriodNotePlacement(value: unknown): RulePeriodNotePlacement {
  if (value === "default" || value === "start" || value === "end") {
    return value;
  }
  return "default";
}

function sanitizeRule(raw: unknown, index: number): FolderRule | null {
  if (!isRecord(raw)) {
    return null;
  }
  const pattern = typeof raw["pattern"] === "string" ? raw["pattern"] : "";
  const id =
    typeof raw["id"] === "string" && raw["id"].length > 0 ? raw["id"] : `rule-${index + 1}`;
  return {
    id,
    pattern,
    order: parseRuleSortOrder(raw["order"]),
    periodNotePlacement: parseRulePeriodNotePlacement(raw["periodNotePlacement"]),
    recursive: typeof raw["recursive"] === "boolean" ? raw["recursive"] : true,
    enabled: typeof raw["enabled"] === "boolean" ? raw["enabled"] : true,
  };
}

export function createFolderRule(
  id: string,
  pattern = "",
  order: RuleSortOrder = "default",
): FolderRule {
  return {
    id,
    pattern,
    order,
    periodNotePlacement: "default",
    recursive: true,
    enabled: true,
  };
}

export function sanitizeSettings(raw: unknown): ChronoSortSettings {
  if (!isRecord(raw)) {
    return {
      ...DEFAULT_SETTINGS,
      includeFolders: [],
    };
  }

  const localeValue = raw["locale"];
  const locale =
    typeof localeValue === "string" && localeValue.trim().length > 0
      ? localeValue.trim()
      : DEFAULT_SETTINGS.locale;

  const rawRules = Array.isArray(raw["includeFolders"]) ? raw["includeFolders"] : [];
  const includeFolders: FolderRule[] = [];
  for (let i = 0; i < rawRules.length; i += 1) {
    const sanitized = sanitizeRule(rawRules[i], i);
    if (sanitized !== null) {
      includeFolders.push(sanitized);
    }
  }

  return {
    defaultOrder: parseSortOrder(raw["defaultOrder"], DEFAULT_SETTINGS.defaultOrder),
    periodNotePlacement: parsePeriodNotePlacement(
      raw["periodNotePlacement"],
      DEFAULT_SETTINGS.periodNotePlacement,
    ),
    locale,
    includeFolders,
  };
}
