import { normalizeMonthToken, stripDiacritics } from "./locale";
import type { LocaleIndex, ParsedDate } from "./types";

const DEFAULT_CANONICAL_YEAR = 2000;
const MS_PER_DAY = 86_400_000;
const MIN_YEAR = 1000;
const MAX_YEAR = 2999;
const MIN_EMBEDDED_YEAR = 1900;
const MAX_EMBEDDED_YEAR = 2199;

export interface ParseDateOptions {
  localeIndex: LocaleIndex;
  isFolder?: boolean;
  contextYear?: number;
}

export function stripFileExtension(name: string, isFolder: boolean): string {
  if (isFolder) {
    return name;
  }
  return name.replace(/\.[A-Za-z][A-Za-z0-9]{0,9}$/u, "");
}

function isValidYmd(year: number, month: number, day: number): boolean {
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function isoWeek1MondayMs(year: number): number {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4MondayOffset = (jan4.getUTCDay() + 6) % 7;
  return Date.UTC(year, 0, 4 - jan4MondayOffset, 0, 0, 0, 0);
}

export function getIsoWeeksInYear(year: number): number {
  const week1 = isoWeek1MondayMs(year);
  const nextWeek1 = isoWeek1MondayMs(year + 1);
  return Math.round((nextWeek1 - week1) / (7 * MS_PER_DAY));
}

function makeDay(year: number, month: number, day: number, hasExplicitYear: boolean): ParsedDate {
  return {
    granularity: "day",
    startMs: Date.UTC(year, month - 1, day, 0, 0, 0, 0),
    endMs: Date.UTC(year, month - 1, day, 23, 59, 59, 999),
    year,
    hasExplicitYear,
  };
}

function makeWeek(year: number, week: number, hasExplicitYear: boolean): ParsedDate | null {
  const maxWeeks = getIsoWeeksInYear(year);
  if (year < MIN_YEAR || year > MAX_YEAR || week < 1 || week > maxWeeks) {
    return null;
  }
  const startMs = isoWeek1MondayMs(year) + (week - 1) * 7 * MS_PER_DAY;
  const endMs = startMs + 7 * MS_PER_DAY - 1;
  return {
    granularity: "week",
    startMs,
    endMs,
    year,
    hasExplicitYear,
  };
}

function makeMonth(year: number, month: number, hasExplicitYear: boolean): ParsedDate {
  return {
    granularity: "month",
    startMs: Date.UTC(year, month - 1, 1, 0, 0, 0, 0),
    endMs: Date.UTC(year, month, 0, 23, 59, 59, 999),
    year,
    hasExplicitYear,
  };
}

function makeQuarter(year: number, quarter: number, hasExplicitYear: boolean): ParsedDate {
  return {
    granularity: "quarter",
    startMs: Date.UTC(year, (quarter - 1) * 3, 1, 0, 0, 0, 0),
    endMs: Date.UTC(year, quarter * 3, 0, 23, 59, 59, 999),
    year,
    hasExplicitYear,
  };
}

function makeYear(year: number): ParsedDate {
  return {
    granularity: "year",
    startMs: Date.UTC(year, 0, 1, 0, 0, 0, 0),
    endMs: Date.UTC(year, 11, 31, 23, 59, 59, 999),
    year,
    hasExplicitYear: true,
  };
}

export function extractContextYear(parentPath: string): number | undefined {
  if (parentPath.length === 0 || parentPath === "/") {
    return undefined;
  }
  const segments = parentPath
    .split("/")
    .filter((segment) => segment.length > 0)
    .reverse();

  for (const segment of segments) {
    const exactMatch = /^(\d{4})(?:[年년])?$/u.exec(segment.trim());
    if (exactMatch !== null) {
      const year = Number(exactMatch[1]);
      if (year >= MIN_YEAR && year <= MAX_YEAR) {
        return year;
      }
    }
    const embeddedMatch = /(?:^|\D)(\d{4})(?!\d)/u.exec(segment);
    if (embeddedMatch !== null) {
      const year = Number(embeddedMatch[1]);
      if (year >= MIN_EMBEDDED_YEAR && year <= MAX_EMBEDDED_YEAR) {
        return year;
      }
    }
  }
  return undefined;
}

function parseNumericFullDate(stem: string): ParsedDate | null {
  const cjk = /(?:^|\D)(\d{4})\s*[年년]\s*(\d{1,2})\s*[月월]\s*(\d{1,2})\s*[日일]/u.exec(stem);
  if (cjk !== null) {
    const year = Number(cjk[1]);
    const month = Number(cjk[2]);
    const day = Number(cjk[3]);
    if (isValidYmd(year, month, day)) {
      return makeDay(year, month, day, true);
    }
  }

  const delimited = /(?:^|\D)(\d{4})([-._])(\d{1,2})\2(\d{1,2})(?!\d)/u.exec(stem);
  if (delimited !== null) {
    const year = Number(delimited[1]);
    const month = Number(delimited[3]);
    const day = Number(delimited[4]);
    if (isValidYmd(year, month, day)) {
      return makeDay(year, month, day, true);
    }
  }

  const compact = /(?:^|\D)(\d{4})(\d{2})(\d{2})(?!\d)/u.exec(stem);
  if (compact !== null) {
    const year = Number(compact[1]);
    const month = Number(compact[2]);
    const day = Number(compact[3]);
    if (isValidYmd(year, month, day)) {
      return makeDay(year, month, day, true);
    }
  }

  return null;
}

function parseWeekDate(stem: string, fallbackYear: number): ParsedDate | null {
  const yearFirst = /(?:^|\D)(\d{4})[\s_-]*(?:[Ww]|week\s*)(\d{1,2})(?!\d)/iu.exec(stem);
  if (yearFirst !== null) {
    return makeWeek(Number(yearFirst[1]), Number(yearFirst[2]), true);
  }

  const weekFirst = /(?:^|[^\p{L}\d])(?:[Ww]|week\s*)(\d{1,2})[\s,_-]+(\d{4})(?!\d)/iu.exec(stem);
  if (weekFirst !== null) {
    return makeWeek(Number(weekFirst[2]), Number(weekFirst[1]), true);
  }

  const standalone = /(?:^|[^\p{L}\d])(?:[Ww](\d{1,2})|week\s+(\d{1,2}))(?![\p{L}\d])/iu.exec(stem);
  if (standalone !== null) {
    const weekStr = standalone[1] ?? standalone[2];
    return makeWeek(fallbackYear, Number(weekStr), false);
  }

  return null;
}

function parseQuarterDate(stem: string, fallbackYear: number): ParsedDate | null {
  const yearFirst = /(?:^|\D)(\d{4})[\s_-]*(?:[Qq]|quarter\s*)([1-4])(?![\p{L}\d])/iu.exec(stem);
  if (yearFirst !== null) {
    const year = Number(yearFirst[1]);
    if (year >= MIN_YEAR && year <= MAX_YEAR) {
      return makeQuarter(year, Number(yearFirst[2]), true);
    }
  }

  const quarterFirst = /(?:^|[^\p{L}\d])(?:[Qq]|quarter\s*)([1-4])[\s,_-]+(\d{4})(?!\d)/iu.exec(
    stem,
  );
  if (quarterFirst !== null) {
    const year = Number(quarterFirst[2]);
    if (year >= MIN_YEAR && year <= MAX_YEAR) {
      return makeQuarter(year, Number(quarterFirst[1]), true);
    }
  }

  const standalone = /(?:^|[^\p{L}\d])(?:[Qq]([1-4])|quarter\s+([1-4]))(?![\p{L}\d])/iu.exec(stem);
  if (standalone !== null) {
    const quarterStr = standalone[1] ?? standalone[2];
    return makeQuarter(fallbackYear, Number(quarterStr), false);
  }

  return null;
}

function parseNumericMonthDate(stem: string): ParsedDate | null {
  const cjk = /(?:^|\D)(\d{4})\s*[年년]\s*(\d{1,2})\s*[月월]/u.exec(stem);
  if (cjk !== null) {
    const year = Number(cjk[1]);
    const month = Number(cjk[2]);
    if (year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12) {
      return makeMonth(year, month, true);
    }
  }

  const delimited = /(?:^|\D)(\d{4})[-._](\d{2})(?!\d)/u.exec(stem);
  if (delimited !== null) {
    const year = Number(delimited[1]);
    const month = Number(delimited[2]);
    if (year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12) {
      return makeMonth(year, month, true);
    }
  }

  return null;
}

interface Token {
  text: string;
  sepBefore: string;
}

function tokenizeForLocalizedDate(stem: string): Token[] {
  // Insert spaces after CJK/Korean date units so "2026年12月3日" or "12月3日" splits cleanly.
  const prepared = stem.replace(/([年년月월日일])(?=\S)/gu, "$1 ");
  const tokens: Token[] = [];
  const regex = /([^\s_,;/|()[\]{}—–-]+)|([\s_,;/|()[\]{}—–-]+)/gu;
  let pendingSep = "";

  for (const match of prepared.matchAll(regex)) {
    const word = match[1];
    if (word !== undefined) {
      tokens.push({ text: word, sepBefore: pendingSep });
      pendingSep = "";
    } else {
      pendingSep += match[0];
    }
  }

  return tokens;
}

function lookupMonth(token: string, localeIndex: LocaleIndex): number | undefined {
  const normalized = normalizeMonthToken(token);
  const direct = localeIndex.months.get(normalized);
  if (direct !== undefined) {
    return direct;
  }
  return localeIndex.months.get(stripDiacritics(normalized));
}

function parseYearToken(token: string | undefined): number | undefined {
  if (token === undefined) {
    return undefined;
  }
  const match = /^(\d{4})(?:[年년])?\.?$/u.exec(token);
  if (match === null) {
    return undefined;
  }
  const year = Number(match[1]);
  return year >= MIN_YEAR && year <= MAX_YEAR ? year : undefined;
}

function parseDayToken(token: string | undefined): number | undefined {
  if (token === undefined) {
    return undefined;
  }
  const match = /^(\d{1,2})(?:st|nd|rd|th|er|e|º|ª|[.日일])?$/iu.exec(token);
  if (match === null) {
    return undefined;
  }
  const day = Number(match[1]);
  return day >= 1 && day <= 31 ? day : undefined;
}

function isConnectorWord(token: string): boolean {
  const lower = token.toLowerCase();
  return lower === "de" || lower === "del" || lower === "of";
}

function neighborIndex(tokens: readonly Token[], start: number, step: 1 | -1): number {
  const idx = start + step;
  const candidate = tokens[idx];
  if (candidate !== undefined && isConnectorWord(candidate.text)) {
    return idx + step;
  }
  return idx;
}

function hasDashOrUnderscore(sep: string): boolean {
  return /[_—–-]/u.test(sep);
}

function resolveLocalizedMonthAt(
  tokens: readonly Token[],
  index: number,
  current: Token,
  month: number,
  fallbackYear: number,
): ParsedDate {
  const prevIdx = neighborIndex(tokens, index, -1);
  const nextIdx = neighborIndex(tokens, index, 1);
  const prev = tokens[prevIdx];
  const next = tokens[nextIdx];

  const prevYear = parseYearToken(prev?.text);
  const nextYear = parseYearToken(next?.text);
  const prevDay = parseDayToken(prev?.text);
  const nextDay = parseDayToken(next?.text);

  // Pattern: YYYY <month> D (e.g. "2026-Dec-03")
  if (prevYear !== undefined && nextDay !== undefined && isValidYmd(prevYear, month, nextDay)) {
    return makeDay(prevYear, month, nextDay, true);
  }

  // Pattern: D <month> YYYY (e.g. "3 December 2026", "3. Dezember 2026", "3 de diciembre de 2026")
  if (prevDay !== undefined && nextYear !== undefined && isValidYmd(nextYear, month, prevDay)) {
    return makeDay(nextYear, month, prevDay, true);
  }

  // Pattern: <month> D YYYY (e.g. "December 3, 2026")
  const afterNextIdx = neighborIndex(tokens, nextIdx, 1);
  const afterNextYear = parseYearToken(tokens[afterNextIdx]?.text);
  if (
    nextDay !== undefined &&
    afterNextYear !== undefined &&
    isValidYmd(afterNextYear, month, nextDay)
  ) {
    return makeDay(afterNextYear, month, nextDay, true);
  }

  // Pattern: <month> D (no year, e.g. "Dec 3", "12月3日")
  if (
    nextDay !== undefined &&
    next !== undefined &&
    !hasDashOrUnderscore(next.sepBefore) &&
    isValidYmd(fallbackYear, month, nextDay)
  ) {
    return makeDay(fallbackYear, month, nextDay, false);
  }

  // Pattern: D <month> (no year, e.g. "3 Dec", "3. Dezember"; ignore numeric prefix "01 - January")
  if (
    prevDay !== undefined &&
    !hasDashOrUnderscore(current.sepBefore) &&
    isValidYmd(fallbackYear, month, prevDay)
  ) {
    return makeDay(fallbackYear, month, prevDay, false);
  }

  // Pattern: YYYY <month> or <month> YYYY
  const explicitYear = prevYear ?? nextYear;
  if (explicitYear !== undefined) {
    return makeMonth(explicitYear, month, true);
  }

  // Standalone localized month (e.g. "January", "Dec", "janvier", "12月", "01 - January")
  return makeMonth(fallbackYear, month, false);
}

function parseLocalizedMonthOrDay(
  stem: string,
  localeIndex: LocaleIndex,
  fallbackYear: number,
): ParsedDate | null {
  const tokens = tokenizeForLocalizedDate(stem);

  for (const [index, current] of tokens.entries()) {
    const month = lookupMonth(current.text, localeIndex);
    if (month !== undefined) {
      return resolveLocalizedMonthAt(tokens, index, current, month, fallbackYear);
    }
  }

  return null;
}

function parseYearDate(stem: string): ParsedDate | null {
  const trimmed = stem.trim();
  const exact = /^(\d{4})(?:[年년])?$/u.exec(trimmed);
  if (exact !== null) {
    const year = Number(exact[1]);
    if (year >= MIN_YEAR && year <= MAX_YEAR) {
      return makeYear(year);
    }
  }

  const embedded = /(?:^|\D)(\d{4})(?!\d)/u.exec(trimmed);
  if (embedded !== null) {
    const year = Number(embedded[1]);
    if (year >= MIN_EMBEDDED_YEAR && year <= MAX_EMBEDDED_YEAR) {
      return makeYear(year);
    }
  }

  return null;
}

export function parseDateFromName(name: string, options: ParseDateOptions): ParsedDate | null {
  const isFolder = options.isFolder ?? false;
  const stem = stripFileExtension(name, isFolder).trim();
  if (stem.length === 0) {
    return null;
  }
  const fallbackYear = options.contextYear ?? DEFAULT_CANONICAL_YEAR;

  return (
    parseNumericFullDate(stem) ??
    parseWeekDate(stem, fallbackYear) ??
    parseQuarterDate(stem, fallbackYear) ??
    parseNumericMonthDate(stem) ??
    parseLocalizedMonthOrDay(stem, options.localeIndex, fallbackYear) ??
    parseYearDate(stem)
  );
}
