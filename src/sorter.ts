import type { DateGranularity, EffectiveFolderConfig, ParsedDate } from "./types";

const GRANULARITY_RANK: Readonly<Record<DateGranularity, number>> = {
  day: 0,
  week: 1,
  month: 2,
  quarter: 3,
  year: 4,
};

export interface SortableItem {
  name: string;
  parsed: ParsedDate;
}

export function compareParsedDates(
  a: ParsedDate,
  b: ParsedDate,
  config: EffectiveFolderConfig,
): number {
  const tsA = config.periodNotePlacement === "start" ? a.startMs : a.endMs;
  const tsB = config.periodNotePlacement === "start" ? b.startMs : b.endMs;

  let diff = tsA - tsB;
  if (diff === 0) {
    const rankA = GRANULARITY_RANK[a.granularity];
    const rankB = GRANULARITY_RANK[b.granularity];
    // At period start, coarser periods (month/week) precede finer periods (day).
    // At period end, coarser periods follow finer periods.
    diff = config.periodNotePlacement === "start" ? rankB - rankA : rankA - rankB;
  }

  return config.order === "asc" ? diff : -diff;
}

export function sortChronologicalItems<T extends SortableItem>(
  items: readonly T[],
  config: EffectiveFolderConfig,
): T[] {
  return [...items].sort((a, b) => {
    const dateCmp = compareParsedDates(a.parsed, b.parsed, config);
    if (dateCmp !== 0) {
      return dateCmp;
    }
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  });
}
