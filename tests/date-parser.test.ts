import moment from "moment/min/moment-with-locales.js";
import { describe, expect, it } from "vitest";
import {
  extractContextYear,
  getIsoWeeksInYear,
  parseDateFromName,
  stripFileExtension,
} from "../src/date-parser";
import { buildLocaleIndex } from "../src/locale";
import type { MomentLike } from "../src/types";

const realMoment = moment as unknown as MomentLike;
const enIndex = buildLocaleIndex(realMoment, "en");
const deIndex = buildLocaleIndex(realMoment, "de");
const frIndex = buildLocaleIndex(realMoment, "fr");
const esIndex = buildLocaleIndex(realMoment, "es");
const ruIndex = buildLocaleIndex(realMoment, "ru");
const jaIndex = buildLocaleIndex(realMoment, "ja");
const koIndex = buildLocaleIndex(realMoment, "ko");
const zhIndex = buildLocaleIndex(realMoment, "zh-cn");

describe("date-parser", () => {
  describe("stripFileExtension", () => {
    it("strips file extensions from files while preserving folders and numeric dots", () => {
      expect(stripFileExtension("2026-12-03.md", false)).toBe("2026-12-03");
      expect(stripFileExtension("2026.12.03.md", false)).toBe("2026.12.03");
      expect(stripFileExtension("2026.12.03", false)).toBe("2026.12.03");
      expect(stripFileExtension("2026.12.03", true)).toBe("2026.12.03");
      expect(stripFileExtension("Notes.v1", true)).toBe("Notes.v1");
    });
  });

  describe("getIsoWeeksInYear", () => {
    it("computes 52-week and 53-week ISO years accurately", () => {
      expect(getIsoWeeksInYear(2020)).toBe(53);
      expect(getIsoWeeksInYear(2026)).toBe(53);
      expect(getIsoWeeksInYear(2025)).toBe(52);
    });
  });

  describe("extractContextYear", () => {
    it("extracts the closest ancestor year from folder paths", () => {
      expect(extractContextYear("")).toBeUndefined();
      expect(extractContextYear("/")).toBeUndefined();
      expect(extractContextYear("Notes/General")).toBeUndefined();
      expect(extractContextYear("Journal/2026/Dec")).toBe(2026);
      expect(extractContextYear("Archive/2024/2025/Jan")).toBe(2025);
      expect(extractContextYear("日記/2026年/12月")).toBe(2026);
      expect(extractContextYear("Archive 2025/Notes")).toBe(2025);
      expect(extractContextYear("Project 0999/Items")).toBeUndefined();
      expect(extractContextYear("0999/3000/Project 1850/Notes")).toBeUndefined();
      expect(extractContextYear("1776/History")).toBe(1776);
    });
  });

  describe("full dates (day granularity)", () => {
    it("parses ISO, delimited, compact, and CJK/Korean numeric dates", () => {
      const iso = parseDateFromName("2026-12-03.md", { localeIndex: enIndex });
      expect(iso).toEqual({
        granularity: "day",
        startMs: Date.UTC(2026, 11, 3, 0, 0, 0, 0),
        endMs: Date.UTC(2026, 11, 3, 23, 59, 59, 999),
        year: 2026,
        hasExplicitYear: true,
      });

      const dotted = parseDateFromName("2026.12.03 Daily.md", { localeIndex: enIndex });
      expect(dotted?.granularity).toBe("day");
      expect(dotted?.startMs).toBe(Date.UTC(2026, 11, 3, 0, 0, 0, 0));

      const underscored = parseDateFromName("2026_12_03", {
        localeIndex: enIndex,
        isFolder: true,
      });
      expect(underscored?.startMs).toBe(Date.UTC(2026, 11, 3, 0, 0, 0, 0));

      const compact = parseDateFromName("20261203 Meeting.md", { localeIndex: enIndex });
      expect(compact?.granularity).toBe("day");
      expect(compact?.startMs).toBe(Date.UTC(2026, 11, 3, 0, 0, 0, 0));

      const jp = parseDateFromName("2026年12月3日.md", { localeIndex: jaIndex });
      expect(jp?.granularity).toBe("day");
      expect(jp?.startMs).toBe(Date.UTC(2026, 11, 3, 0, 0, 0, 0));

      const kr = parseDateFromName("2026년 12월 3일.md", { localeIndex: koIndex });
      expect(kr?.granularity).toBe("day");
      expect(kr?.startMs).toBe(Date.UTC(2026, 11, 3, 0, 0, 0, 0));
    });

    it("rejects invalid calendar dates", () => {
      expect(parseDateFromName("2026-02-30.md", { localeIndex: enIndex })?.granularity).not.toBe(
        "day",
      );
      expect(parseDateFromName("0999-12-03.md", { localeIndex: enIndex })).toBeNull();
      expect(parseDateFromName("20261301.md", { localeIndex: enIndex })).toBeNull();
      expect(
        parseDateFromName("2026年02月30日.md", { localeIndex: jaIndex })?.granularity,
      ).not.toBe("day");
      expect(parseDateFromName("2026-02-00.md", { localeIndex: enIndex })?.granularity).not.toBe(
        "day",
      );
    });

    it("parses localized month-name full dates across languages", () => {
      const ymd = parseDateFromName("2026-Dec-03.md", { localeIndex: enIndex });
      expect(ymd?.granularity).toBe("day");
      expect(ymd?.startMs).toBe(Date.UTC(2026, 11, 3));

      const mdy = parseDateFromName("December 3rd, 2026.md", { localeIndex: enIndex });
      expect(mdy?.granularity).toBe("day");
      expect(mdy?.startMs).toBe(Date.UTC(2026, 11, 3));

      const dmyDe = parseDateFromName("3. Dezember 2026.md", { localeIndex: deIndex });
      expect(dmyDe?.granularity).toBe("day");
      expect(dmyDe?.startMs).toBe(Date.UTC(2026, 11, 3));

      const dmyEs = parseDateFromName("3 de diciembre de 2026.md", { localeIndex: esIndex });
      expect(dmyEs?.granularity).toBe("day");
      expect(dmyEs?.startMs).toBe(Date.UTC(2026, 11, 3));

      const dmyFr = parseDateFromName("1er janvier 2026.md", { localeIndex: frIndex });
      expect(dmyFr?.granularity).toBe("day");
      expect(dmyFr?.startMs).toBe(Date.UTC(2026, 0, 1));

      const dmyRu = parseDateFromName("3 декабря 2026.md", { localeIndex: ruIndex });
      expect(dmyRu?.granularity).toBe("day");
      expect(dmyRu?.startMs).toBe(Date.UTC(2026, 11, 3));

      const mdNoYear = parseDateFromName("Dec 3.md", {
        localeIndex: enIndex,
        contextYear: 2026,
      });
      expect(mdNoYear?.granularity).toBe("day");
      expect(mdNoYear?.startMs).toBe(Date.UTC(2026, 11, 3));
      expect(mdNoYear?.hasExplicitYear).toBe(false);

      const dmNoYear = parseDateFromName("3 Dec.md", {
        localeIndex: enIndex,
        contextYear: 2026,
      });
      expect(dmNoYear?.granularity).toBe("day");
      expect(dmNoYear?.startMs).toBe(Date.UTC(2026, 11, 3));

      const cjkNoYear = parseDateFromName("12月3日.md", {
        localeIndex: jaIndex,
        contextYear: 2026,
      });
      expect(cjkNoYear?.granularity).toBe("day");
      expect(cjkNoYear?.startMs).toBe(Date.UTC(2026, 11, 3));
    });
  });

  describe("weeks", () => {
    it("parses ISO weeks and computes exact Monday-to-Sunday UTC boundaries", () => {
      const w49 = parseDateFromName("2026-W49.md", { localeIndex: enIndex });
      expect(w49).toEqual({
        granularity: "week",
        startMs: Date.UTC(2026, 10, 30, 0, 0, 0, 0),
        endMs: Date.UTC(2026, 11, 6, 23, 59, 59, 999),
        year: 2026,
        hasExplicitYear: true,
      });

      // Verify exact match against moment.js ISO week calculation
      expect(w49?.startMs).toBe(
        moment.utc().isoWeekYear(2026).isoWeek(49).startOf("isoWeek").valueOf(),
      );
      expect(w49?.endMs).toBe(
        moment.utc().isoWeekYear(2026).isoWeek(49).endOf("isoWeek").valueOf(),
      );

      expect(parseDateFromName("2026 Week 49.md", { localeIndex: enIndex })?.startMs).toBe(
        w49?.startMs,
      );
      expect(parseDateFromName("W49 2026.md", { localeIndex: enIndex })?.startMs).toBe(
        w49?.startMs,
      );
      expect(parseDateFromName("Week 49, 2026.md", { localeIndex: enIndex })?.startMs).toBe(
        w49?.startMs,
      );

      const standaloneW = parseDateFromName("W49.md", {
        localeIndex: enIndex,
        contextYear: 2026,
      });
      expect(standaloneW?.startMs).toBe(w49?.startMs);
      expect(standaloneW?.hasExplicitYear).toBe(false);

      const standaloneWord = parseDateFromName("Week 49.md", {
        localeIndex: enIndex,
        contextYear: 2026,
      });
      expect(standaloneWord?.startMs).toBe(w49?.startMs);
    });

    it("rejects out-of-range weeks", () => {
      expect(parseDateFromName("2025-W53.md", { localeIndex: enIndex })?.granularity).not.toBe(
        "week",
      );
      expect(parseDateFromName("2026-W00.md", { localeIndex: enIndex })?.granularity).not.toBe(
        "week",
      );
      expect(parseDateFromName("0999-W01.md", { localeIndex: enIndex })).toBeNull();
    });
  });

  describe("quarters", () => {
    it("parses year+quarter and standalone quarter formats", () => {
      const q4 = parseDateFromName("2026-Q4.md", { localeIndex: enIndex });
      expect(q4).toEqual({
        granularity: "quarter",
        startMs: Date.UTC(2026, 9, 1, 0, 0, 0, 0),
        endMs: Date.UTC(2026, 11, 31, 23, 59, 59, 999),
        year: 2026,
        hasExplicitYear: true,
      });

      expect(parseDateFromName("Q4 2026.md", { localeIndex: enIndex })?.startMs).toBe(q4?.startMs);
      expect(parseDateFromName("Quarter 4 2026.md", { localeIndex: enIndex })?.startMs).toBe(
        q4?.startMs,
      );
      expect(
        parseDateFromName("Q1 Review.md", { localeIndex: enIndex, contextYear: 2026 })?.startMs,
      ).toBe(Date.UTC(2026, 0, 1));
      expect(
        parseDateFromName("Quarter 2.md", { localeIndex: enIndex, contextYear: 2026 })?.startMs,
      ).toBe(Date.UTC(2026, 3, 1));

      expect(parseDateFromName("0999-Q1.md", { localeIndex: enIndex })?.granularity).toBe(
        "quarter",
      );
      expect(parseDateFromName("Q1 3500.md", { localeIndex: enIndex })?.hasExplicitYear).toBe(
        false,
      );
    });
  });

  describe("months", () => {
    it("parses numeric, CJK/Korean, and localized month names", () => {
      const numMonth = parseDateFromName("2026-12.md", { localeIndex: enIndex });
      expect(numMonth).toEqual({
        granularity: "month",
        startMs: Date.UTC(2026, 11, 1, 0, 0, 0, 0),
        endMs: Date.UTC(2026, 11, 31, 23, 59, 59, 999),
        year: 2026,
        hasExplicitYear: true,
      });

      expect(
        parseDateFromName("2026年12月", { localeIndex: jaIndex, isFolder: true })?.startMs,
      ).toBe(Date.UTC(2026, 11, 1));
      expect(
        parseDateFromName("2026년 12월", { localeIndex: koIndex, isFolder: true })?.startMs,
      ).toBe(Date.UTC(2026, 11, 1));
      expect(parseDateFromName("2026-Dec", { localeIndex: enIndex, isFolder: true })?.startMs).toBe(
        Date.UTC(2026, 11, 1),
      );
      expect(
        parseDateFromName("Februar 2027", { localeIndex: deIndex, isFolder: true })?.startMs,
      ).toBe(Date.UTC(2027, 1, 1));
      expect(
        parseDateFromName("février", { localeIndex: frIndex, isFolder: true, contextYear: 2026 })
          ?.startMs,
      ).toBe(Date.UTC(2026, 1, 1));
      expect(
        parseDateFromName("fevrier", { localeIndex: frIndex, isFolder: true, contextYear: 2026 })
          ?.startMs,
      ).toBe(Date.UTC(2026, 1, 1));
      expect(
        parseDateFromName("一月", { localeIndex: zhIndex, isFolder: true, contextYear: 2026 })
          ?.startMs,
      ).toBe(Date.UTC(2026, 0, 1));

      // Leading numeric prefix like "01 - January" should parse as month, not day 1
      const prefixed = parseDateFromName("01 - January", {
        localeIndex: enIndex,
        isFolder: true,
        contextYear: 2026,
      });
      expect(prefixed?.granularity).toBe("month");
      expect(prefixed?.startMs).toBe(Date.UTC(2026, 0, 1));

      // Out-of-range numeric months fall back cleanly
      expect(
        parseDateFromName("2026年13月", { localeIndex: jaIndex, isFolder: true })?.granularity,
      ).toBe("year");
      expect(
        parseDateFromName("2026-13", { localeIndex: enIndex, isFolder: true })?.granularity,
      ).toBe("year");
      expect(parseDateFromName("0999-01", { localeIndex: enIndex, isFolder: true })).toBeNull();
    });

    it("handles diacritic lookup fallback when locale index lacks accented key", () => {
      const asciiOnlyIndex = {
        locale: "fr",
        months: new Map<string, number>([["fevrier", 2]]),
      };
      const parsed = parseDateFromName("février 2026", {
        localeIndex: asciiOnlyIndex,
        isFolder: true,
      });
      expect(parsed?.granularity).toBe("month");
      expect(parsed?.startMs).toBe(Date.UTC(2026, 1, 1));
    });

    it("does not match partial words inside non-month names", () => {
      expect(parseDateFromName("Marketing", { localeIndex: enIndex, isFolder: true })).toBeNull();
      expect(parseDateFromName("Maybe", { localeIndex: enIndex, isFolder: true })).toBeNull();
      expect(parseDateFromName("README.md", { localeIndex: enIndex })).toBeNull();
    });
  });

  describe("years and edge cases", () => {
    it("parses standalone and embedded years while rejecting invalid ones", () => {
      const y2026 = parseDateFromName("2026", { localeIndex: enIndex, isFolder: true });
      expect(y2026).toEqual({
        granularity: "year",
        startMs: Date.UTC(2026, 0, 1, 0, 0, 0, 0),
        endMs: Date.UTC(2026, 11, 31, 23, 59, 59, 999),
        year: 2026,
        hasExplicitYear: true,
      });

      expect(parseDateFromName("1776", { localeIndex: enIndex, isFolder: true })?.year).toBe(1776);
      expect(parseDateFromName("2026年", { localeIndex: jaIndex, isFolder: true })?.year).toBe(
        2026,
      );
      expect(parseDateFromName("2026 Summary.md", { localeIndex: enIndex })?.year).toBe(2026);
      expect(parseDateFromName("0999", { localeIndex: enIndex, isFolder: true })).toBeNull();
      expect(parseDateFromName("3000", { localeIndex: enIndex, isFolder: true })).toBeNull();
      expect(parseDateFromName("Port 3000.md", { localeIndex: enIndex })).toBeNull();
      expect(parseDateFromName("   ", { localeIndex: enIndex })).toBeNull();
      expect(
        parseDateFromName("0999 Dec", { localeIndex: enIndex, isFolder: true })?.hasExplicitYear,
      ).toBe(false);
      expect(
        parseDateFromName("99 Dec", { localeIndex: enIndex, isFolder: true })?.granularity,
      ).toBe("month");
    });
  });
});
