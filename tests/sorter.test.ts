import moment from "moment/min/moment-with-locales.js";
import { describe, expect, it } from "vitest";
import { parseDateFromName } from "../src/date-parser";
import { buildLocaleIndex } from "../src/locale";
import { compareParsedDates, sortChronologicalItems } from "../src/sorter";
import type { EffectiveFolderConfig, MomentLike } from "../src/types";

const realMoment = moment as unknown as MomentLike;
const enIndex = buildLocaleIndex(realMoment, "en");

function parseItems(names: readonly string[], contextYear?: number) {
  return names.map((name) => {
    const parsed = parseDateFromName(
      name,
      contextYear !== undefined ? { localeIndex: enIndex, contextYear } : { localeIndex: enIndex },
    );
    if (parsed === null) {
      throw new Error(`Expected "${name}" to parse as a date`);
    }
    return { name, parsed };
  });
}

describe("sorter", () => {
  it("matches the exact user scenario: Journal/2026/Dec with week note at end or start", () => {
    const notes = parseItems(["2026-12-01.md", "2026-12-02.md", "2026-12-03.md", "2026-W49.md"]);

    // Reverse chronological (desc) + week note at end:
    // 2026-W49 (ends Dec 6), 2026-12-03, 2026-12-02, 2026-12-01
    expect(
      sortChronologicalItems(notes, { order: "desc", periodNotePlacement: "end" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-W49.md", "2026-12-03.md", "2026-12-02.md", "2026-12-01.md"]);

    // Reverse chronological (desc) + week note at start:
    // 2026-12-03, 2026-12-02, 2026-12-01, 2026-W49 (starts Nov 30)
    expect(
      sortChronologicalItems(notes, { order: "desc", periodNotePlacement: "start" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-12-03.md", "2026-12-02.md", "2026-12-01.md", "2026-W49.md"]);

    // Chronological (asc) + week note at start:
    // 2026-W49, 2026-12-01, 2026-12-02, 2026-12-03
    expect(
      sortChronologicalItems(notes, { order: "asc", periodNotePlacement: "start" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-W49.md", "2026-12-01.md", "2026-12-02.md", "2026-12-03.md"]);

    // Chronological (asc) + week note at end:
    // 2026-12-01, 2026-12-02, 2026-12-03, 2026-W49
    expect(
      sortChronologicalItems(notes, { order: "asc", periodNotePlacement: "end" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-12-01.md", "2026-12-02.md", "2026-12-03.md", "2026-W49.md"]);
  });

  it("orders coarser period notes cleanly on identical boundary timestamps", () => {
    const startBoundary = parseItems(["2026-01-01.md", "2026-01.md", "2026-Q1.md", "2026.md"]);

    expect(
      sortChronologicalItems(startBoundary, { order: "asc", periodNotePlacement: "start" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026.md", "2026-Q1.md", "2026-01.md", "2026-01-01.md"]);

    expect(
      sortChronologicalItems(startBoundary, { order: "desc", periodNotePlacement: "start" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-01-01.md", "2026-01.md", "2026-Q1.md", "2026.md"]);

    const endBoundary = parseItems(["2026-12-31.md", "2026-12.md", "2026-Q4.md", "2026.md"]);

    expect(
      sortChronologicalItems(endBoundary, { order: "asc", periodNotePlacement: "end" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-12-31.md", "2026-12.md", "2026-Q4.md", "2026.md"]);

    expect(
      sortChronologicalItems(endBoundary, { order: "desc", periodNotePlacement: "end" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026.md", "2026-Q4.md", "2026-12.md", "2026-12-31.md"]);

    // Sunday end of week vs weekly note on exact same endMs
    const weekEndTie = parseItems(["2026-12-06.md", "2026-W49.md"]);
    expect(
      sortChronologicalItems(weekEndTie, { order: "desc", periodNotePlacement: "end" }).map(
        (n) => n.name,
      ),
    ).toEqual(["2026-W49.md", "2026-12-06.md"]);
  });

  it("uses deterministic name tie-breaking for identical dates", () => {
    const sameDay = parseItems(["2026-12-03 Beta.md", "2026-12-03 Alpha.md"]);
    const [first, second] = sameDay;
    if (first === undefined || second === undefined) {
      throw new Error("Expected two parsed items");
    }
    const config: EffectiveFolderConfig = { order: "asc", periodNotePlacement: "start" };
    expect(compareParsedDates(first.parsed, second.parsed, config)).toBe(0);
    expect(sortChronologicalItems(sameDay, config).map((n) => n.name)).toEqual([
      "2026-12-03 Alpha.md",
      "2026-12-03 Beta.md",
    ]);
  });
});
