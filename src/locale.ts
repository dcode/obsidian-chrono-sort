import type { LocaleIndex, MomentLike } from "./types";

const ENGLISH_MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

export function normalizeMonthToken(raw: string): string {
  return raw.normalize("NFC").trim().toLowerCase().replace(/\.+$/u, "");
}

export function stripDiacritics(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/\p{Diacritic}+/gu, "")
    .normalize("NFC");
}

function registerMonthVariant(target: Map<string, number>, raw: string, monthNumber: number): void {
  const normalized = normalizeMonthToken(raw);
  if (normalized.length === 0) {
    return;
  }
  if (!target.has(normalized)) {
    target.set(normalized, monthNumber);
  }
  const lettersAndDigits = normalized.replace(/[^\p{L}\p{N}]+/gu, "");
  if (lettersAndDigits.length > 0 && !target.has(lettersAndDigits)) {
    target.set(lettersAndDigits, monthNumber);
  }
  const asciiFolded = stripDiacritics(normalized);
  if (asciiFolded.length > 0 && !target.has(asciiFolded)) {
    target.set(asciiFolded, monthNumber);
  }
}

function addLocaleMonths(
  target: Map<string, number>,
  momentLib: MomentLike,
  localeKey: string,
): void {
  const localeData = momentLib.localeData(localeKey);
  if (!localeData) {
    return;
  }

  const fullMonths = localeData.months();
  const shortMonths = localeData.monthsShort();

  for (let i = 0; i < 12; i += 1) {
    const monthNumber = i + 1;
    const full = fullMonths[i];
    if (full !== undefined) {
      registerMonthVariant(target, full, monthNumber);
    }
    const short = shortMonths[i];
    if (short !== undefined) {
      registerMonthVariant(target, short, monthNumber);
    }

    // Also capture contextual/genitive forms (e.g., Russian "января", Polish "stycznia").
    const sample = momentLib.utc([2026, i, 15]).locale(localeKey);
    registerMonthVariant(target, localeData.months(sample, "D MMMM"), monthNumber);
    registerMonthVariant(target, localeData.monthsShort(sample, "D MMM"), monthNumber);
  }
}

export function resolveEffectiveLocale(
  configuredLocale: string,
  momentLib: MomentLike | undefined,
): string {
  if (configuredLocale !== "auto" && configuredLocale.trim().length > 0) {
    return configuredLocale.trim();
  }
  if (momentLib) {
    const active = momentLib.locale();
    if (active.trim().length > 0) {
      return active.trim();
    }
  }
  return "en";
}

export function getAvailableLocales(momentLib: MomentLike | undefined): string[] {
  if (!momentLib) {
    return ["en"];
  }
  const locales = [...momentLib.locales()].sort((a, b) => a.localeCompare(b));
  return locales.length > 0 ? locales : ["en"];
}

export function buildLocaleIndex(
  momentLib: MomentLike | undefined,
  configuredLocale = "auto",
): LocaleIndex {
  const effectiveLocale = resolveEffectiveLocale(configuredLocale, momentLib);
  const months = new Map<string, number>();

  // Load the active/configured locale first so its month tokens take priority.
  if (momentLib) {
    addLocaleMonths(months, momentLib, effectiveLocale);
  }

  // Always layer English full & 3-letter abbreviations as a fallback.
  for (const [index, monthName] of ENGLISH_MONTHS.entries()) {
    registerMonthVariant(months, monthName, index + 1);
    registerMonthVariant(months, monthName.slice(0, 3), index + 1);
  }

  return {
    locale: effectiveLocale,
    months,
  };
}
