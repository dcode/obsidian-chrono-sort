export type SortOrder = "asc" | "desc";
export type RuleSortOrder = "default" | SortOrder;

export type PeriodNotePlacement = "start" | "end";
export type RulePeriodNotePlacement = "default" | PeriodNotePlacement;

export type DateGranularity = "day" | "week" | "month" | "quarter" | "year";

export interface FolderRule {
  id: string;
  pattern: string;
  order: RuleSortOrder;
  periodNotePlacement: RulePeriodNotePlacement;
  recursive: boolean;
  enabled: boolean;
}

export interface ChronoSortSettings {
  defaultOrder: SortOrder;
  periodNotePlacement: PeriodNotePlacement;
  locale: string;
  includeFolders: FolderRule[];
}

export interface VaultItem {
  path: string;
  name: string;
  parentPath: string;
  isFolder: boolean;
}

export interface ParsedDate {
  granularity: DateGranularity;
  startMs: number;
  endMs: number;
  year: number;
  hasExplicitYear: boolean;
}

export interface EffectiveFolderConfig {
  order: SortOrder;
  periodNotePlacement: PeriodNotePlacement;
}

export interface MomentInstanceLike {
  locale(locale: string): MomentInstanceLike;
  isoWeekYear(year: number): MomentInstanceLike;
  isoWeek(week: number): MomentInstanceLike;
  isoWeeksInYear(): number;
  startOf(unit: "isoWeek"): MomentInstanceLike;
  endOf(unit: "isoWeek"): MomentInstanceLike;
  valueOf(): number;
}

export interface MomentLocaleDataLike {
  months(): string[];
  months(momentToFormat: MomentInstanceLike, format?: string): string;
  monthsShort(): string[];
  monthsShort(momentToFormat: MomentInstanceLike, format?: string): string;
}

export interface MomentLike {
  locale(): string;
  locales(): string[];
  localeData(key?: string): MomentLocaleDataLike | null | undefined;
  utc(input?: number[]): MomentInstanceLike;
}

export interface LocaleIndex {
  locale: string;
  months: ReadonlyMap<string, number>;
}
