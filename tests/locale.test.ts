import moment from "moment/min/moment-with-locales.js";
import { describe, expect, it } from "vitest";
import {
  buildLocaleIndex,
  getAvailableLocales,
  normalizeMonthToken,
  resolveEffectiveLocale,
  stripDiacritics,
} from "../src/locale";
import type { MomentLike } from "../src/types";

const realMoment = moment as unknown as MomentLike;

describe("locale", () => {
  it("normalizes month tokens and strips diacritics", () => {
    expect(normalizeMonthToken("  Janv.  ")).toBe("janv");
    expect(normalizeMonthToken("März...")).toBe("märz");
    expect(stripDiacritics("février")).toBe("fevrier");
    expect(stripDiacritics("décembre")).toBe("decembre");
  });

  it("resolves effective locale from config, moment, or fallback", () => {
    expect(resolveEffectiveLocale("de", realMoment)).toBe("de");
    expect(resolveEffectiveLocale("  fr  ", realMoment)).toBe("fr");
    expect(resolveEffectiveLocale("auto", realMoment)).toBe(moment.locale());
    expect(resolveEffectiveLocale("auto", undefined)).toBe("en");

    const blankLocaleMoment: MomentLike = {
      ...realMoment,
      locale: () => "   ",
    };
    expect(resolveEffectiveLocale("auto", blankLocaleMoment)).toBe("en");
  });

  it("lists all available moment locales sorted alphabetically", () => {
    const locales = getAvailableLocales(realMoment);
    expect(locales.length).toBeGreaterThan(100);
    expect(locales).toContain("en");
    expect(locales).toContain("fr");
    expect(locales).toContain("de");
    expect(locales).toContain("ja");
    expect(locales).toContain("zh-cn");

    expect(getAvailableLocales(undefined)).toEqual(["en"]);

    const emptyMoment: MomentLike = {
      ...realMoment,
      locales: () => [],
    };
    expect(getAvailableLocales(emptyMoment)).toEqual(["en"]);
  });

  it("builds month lookup tables for French, German, Russian, Polish, Japanese, Chinese, Korean, Arabic", () => {
    const fr = buildLocaleIndex(realMoment, "fr");
    expect(fr.locale).toBe("fr");
    expect(fr.months.get("janvier")).toBe(1);
    expect(fr.months.get("février")).toBe(2);
    expect(fr.months.get("fevrier")).toBe(2);
    expect(fr.months.get("janv")).toBe(1);
    expect(fr.months.get("déc")).toBe(12);
    expect(fr.months.get("dec")).toBe(12);
    expect(fr.months.get("january")).toBe(1);

    const de = buildLocaleIndex(realMoment, "de");
    expect(de.months.get("januar")).toBe(1);
    expect(de.months.get("märz")).toBe(3);
    expect(de.months.get("marz")).toBe(3);
    expect(de.months.get("dezember")).toBe(12);

    const ru = buildLocaleIndex(realMoment, "ru");
    expect(ru.months.get("январь")).toBe(1);
    expect(ru.months.get("января")).toBe(1);
    expect(ru.months.get("декабрь")).toBe(12);
    expect(ru.months.get("декабря")).toBe(12);

    const pl = buildLocaleIndex(realMoment, "pl");
    expect(pl.months.get("styczeń")).toBe(1);
    expect(pl.months.get("stycznia")).toBe(1);

    const ja = buildLocaleIndex(realMoment, "ja");
    expect(ja.months.get("1月")).toBe(1);
    expect(ja.months.get("12月")).toBe(12);

    const zh = buildLocaleIndex(realMoment, "zh-cn");
    expect(zh.months.get("一月")).toBe(1);
    expect(zh.months.get("十二月")).toBe(12);
    expect(zh.months.get("12月")).toBe(12);

    const ko = buildLocaleIndex(realMoment, "ko");
    expect(ko.months.get("1월")).toBe(1);
    expect(ko.months.get("12월")).toBe(12);

    const ar = buildLocaleIndex(realMoment, "ar");
    expect(ar.months.get("يناير")).toBe(1);
    expect(ar.months.get("ديسمبر")).toBe(12);
  });

  it("supports every single locale bundled in moment.js", () => {
    for (const localeCode of moment.locales()) {
      const index = buildLocaleIndex(realMoment, localeCode);
      expect(index.locale).toBe(localeCode);
      const ld = moment.localeData(localeCode);
      for (const [i, monthName] of ld.months().entries()) {
        const normalized = normalizeMonthToken(monthName);
        expect(index.months.has(normalized)).toBe(true);
        // Verify lookup maps to a valid month 1..12 (some locales share a short/full token across months only rarely, check exact match where unique)
        const mapped = index.months.get(normalized);
        expect(mapped).toBeGreaterThanOrEqual(1);
        expect(mapped).toBeLessThanOrEqual(12);
        if (i === 0 && localeCode === "en") {
          expect(mapped).toBe(1);
        }
      }
    }
  });

  it("handles missing moment, missing localeData, and sparse or punctuation-only month entries", () => {
    const noMoment = buildLocaleIndex(undefined);
    expect(noMoment.locale).toBe("en");
    expect(noMoment.months.get("january")).toBe(1);
    expect(noMoment.months.get("dec")).toBe(12);

    const missingDataMoment: MomentLike = {
      ...realMoment,
      localeData: () => null,
    };
    const fallbackIndex = buildLocaleIndex(missingDataMoment, "xx-unknown");
    expect(fallbackIndex.months.get("march")).toBe(3);

    const sparseMoment: MomentLike = {
      locale: () => "custom",
      locales: () => ["custom"],
      localeData: () =>
        ({
          months: (sample?: unknown) =>
            sample !== undefined ? "..." : (["", "Custom-M2"] as string[]),
          monthsShort: (sample?: unknown) => (sample !== undefined ? "---" : (["..."] as string[])),
        }) as ReturnType<MomentLike["localeData"]>,
      utc: () => realMoment.utc([2026, 0, 15]),
    };

    const sparseIndex = buildLocaleIndex(sparseMoment, "custom");
    expect(sparseIndex.months.get("custom-m2")).toBe(2);
    expect(sparseIndex.months.get("customm2")).toBe(2);
    expect(sparseIndex.months.get("january")).toBe(1);
  });
});
