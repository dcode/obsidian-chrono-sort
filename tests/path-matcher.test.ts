import moment from "moment/min/moment-with-locales.js";
import { describe, expect, it } from "vitest";
import { createFolderRule, DEFAULT_SETTINGS } from "../src/defaults";
import { buildLocaleIndex } from "../src/locale";
import { normalizePath, resolveFolderConfig, splitPathSegments } from "../src/path-matcher";
import type { ChronoSortSettings, MomentLike, VaultItem } from "../src/types";

const realMoment = moment as unknown as MomentLike;
const enIndex = buildLocaleIndex(realMoment, "en");

function makeFile(path: string, parentPath: string): VaultItem {
  const parts = path.split("/");
  return {
    path,
    name: parts[parts.length - 1] ?? path,
    parentPath,
    isFolder: false,
  };
}

function makeFolder(path: string, parentPath: string): VaultItem {
  const parts = path.split("/");
  return {
    path,
    name: parts[parts.length - 1] ?? path,
    parentPath,
    isFolder: true,
  };
}

describe("path-matcher", () => {
  it("normalizes and splits paths cleanly", () => {
    expect(normalizePath("/Journal/2026/Dec/")).toBe("Journal/2026/Dec");
    expect(normalizePath("  \\Journal//2026\\  ")).toBe("Journal/2026");
    expect(normalizePath("/")).toBe("");
    expect(normalizePath("")).toBe("");
    expect(splitPathSegments("")).toEqual([]);
    expect(splitPathSegments("Journal/2026")).toEqual(["Journal", "2026"]);
  });

  it("applies default settings to all folders when includeFolders is empty", () => {
    const settings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      defaultOrder: "desc",
      periodNotePlacement: "end",
      includeFolders: [],
    };
    expect(resolveFolderConfig("Journal/2026/Dec", [], settings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "end",
    });
  });

  it("matches exact folders, recursive suffixes (... and **), wildcards, and date tokens", () => {
    const settings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      includeFolders: [
        {
          ...createFolderRule("r1", "Meetings/[MMM]/...", "asc"),
          recursive: false,
        },
        {
          ...createFolderRule("r2", "Journal/[MMM]/[YYYY-MM-DD]", "desc"),
          periodNotePlacement: "end",
          recursive: false,
        },
        {
          ...createFolderRule("r3", "Archive/*/[YYYY]/**", "desc"),
          recursive: false,
        },
        {
          ...createFolderRule("r4", "Numeric/[MM]", "asc"),
          recursive: false,
        },
      ],
    };

    // Meetings/[MMM]/... matches Meetings/Jan and Meetings/Jan/2026
    expect(resolveFolderConfig("Meetings/Jan", [], settings, enIndex)).toEqual({
      order: "asc",
      periodNotePlacement: "start",
    });
    expect(resolveFolderConfig("Meetings/Jan/Sub", [], settings, enIndex)).toEqual({
      order: "asc",
      periodNotePlacement: "start",
    });
    expect(resolveFolderConfig("Meetings/Notes", [], settings, enIndex)).toBeNull();
    expect(resolveFolderConfig("Meetings", [], settings, enIndex)).toBeNull();

    // Journal/[MMM]/[YYYY-MM-DD] matches Journal/Dec when it contains daily notes
    const decFiles = [
      makeFile("Journal/Dec/2026-12-03.md", "Journal/Dec"),
      makeFile("Journal/Dec/2026-12-02.md", "Journal/Dec"),
    ];
    expect(resolveFolderConfig("Journal/Dec", decFiles, settings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "end",
    });

    // Does NOT match Journal/Dec when children are not daily notes
    const nonDateFiles = [makeFile("Journal/Dec/Notes.md", "Journal/Dec")];
    expect(resolveFolderConfig("Journal/Dec", nonDateFiles, settings, enIndex)).toBeNull();

    // Also matches literal folder Journal/Dec/2026-12-03 directly
    expect(resolveFolderConfig("Journal/Dec/2026-12-03", [], settings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "end",
    });

    // Wildcard + [YYYY] + **
    expect(resolveFolderConfig("Archive/Work/2026/Q1", [], settings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "start",
    });
    expect(resolveFolderConfig("Archive/Work/Misc/Q1", [], settings, enIndex)).toBeNull();

    // Numeric month folder matched by [MM]
    expect(resolveFolderConfig("Numeric/04", [], settings, enIndex)).toEqual({
      order: "asc",
      periodNotePlacement: "start",
    });
  });

  it("handles root patterns, disabled/blank rules, and invalid bracket tokens", () => {
    const settings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      includeFolders: [
        { ...createFolderRule("disabled", "Journal", "desc"), enabled: false },
        { ...createFolderRule("blank", "   ", "desc"), enabled: true },
        { ...createFolderRule("unknown-token", "Box/[UNKNOWN]", "desc"), recursive: false },
        { ...createFolderRule("root-only", "/", "desc"), recursive: false },
      ],
    };

    expect(resolveFolderConfig("", [], settings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "start",
    });
    expect(resolveFolderConfig("Journal", [], settings, enIndex)).toBeNull();
    expect(resolveFolderConfig("Box/2026", [], settings, enIndex)).toBeNull();
    expect(
      resolveFolderConfig("Box", [makeFolder("Box/2026", "Box")], settings, enIndex),
    ).toBeNull();

    // Recursive root rule ("**")
    const recursiveRootSettings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      includeFolders: [{ ...createFolderRule("root-all", "**", "desc"), recursive: false }],
    };
    expect(resolveFolderConfig("Anywhere/Deep", [], recursiveRootSettings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "start",
    });
  });

  it("resolves rule precedence by tier (exact > recursive > child-token), specificity, and list order", () => {
    const settings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      includeFolders: [
        { ...createFolderRule("general", "Journal", "asc"), recursive: true },
        { ...createFolderRule("child-rule", "Journal/[YYYY]/[MMM]", "desc"), recursive: false },
        { ...createFolderRule("wild", "Journal/*", "asc"), recursive: false },
        { ...createFolderRule("token", "Journal/[YYYY]", "desc"), recursive: false },
        { ...createFolderRule("literal-early", "Journal/2026", "asc"), recursive: false },
        { ...createFolderRule("literal-late", "Journal/2026", "desc"), recursive: false },
      ],
    };

    // Exact match on Journal beats child-token & recursive
    expect(resolveFolderConfig("Journal", [], settings, enIndex)?.order).toBe("asc");

    // Exact literal beats token & wildcard; later equal-score literal wins
    const monthChildren = [makeFolder("Journal/2026/Dec", "Journal/2026")];
    expect(resolveFolderConfig("Journal/2026", monthChildren, settings, enIndex)?.order).toBe(
      "desc",
    );

    // Token [YYYY] beats wildcard * on Journal/2025
    expect(resolveFolderConfig("Journal/2025", [], settings, enIndex)?.order).toBe("desc");

    // Exact Journal/[YYYY]/[MMM] beats recursive Journal on Journal/2026/Dec
    expect(resolveFolderConfig("Journal/2026/Dec", [], settings, enIndex)?.order).toBe("desc");

    // Recursive Journal still applies to Journal/2026/Dec/Extra
    expect(resolveFolderConfig("Journal/2026/Dec/Extra", [], settings, enIndex)?.order).toBe("asc");

    // Non-matching prefix in child-token check returns null cleanly
    const singleChildRule: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      includeFolders: [
        { ...createFolderRule("c1", "Other/[MMM]/[YYYY-MM-DD]", "desc"), recursive: false },
      ],
    };
    expect(
      resolveFolderConfig(
        "Journal/Dec",
        [makeFile("Journal/Dec/2026-12-03.md", "Journal/Dec")],
        singleChildRule,
        enIndex,
      ),
    ).toBeNull();
  });

  it("inherits default order and period placement when a rule uses default", () => {
    const settings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      defaultOrder: "desc",
      periodNotePlacement: "end",
      includeFolders: [createFolderRule("r1", "Journal", "default")],
    };

    expect(resolveFolderConfig("Journal", [], settings, enIndex)).toEqual({
      order: "desc",
      periodNotePlacement: "end",
    });
  });

  it("handles exact tier higher-score rule followed by lower-score rule", () => {
    const settings: ChronoSortSettings = {
      ...DEFAULT_SETTINGS,
      includeFolders: [
        { ...createFolderRule("literal", "Journal/2026", "desc"), recursive: false },
        { ...createFolderRule("wildcard", "Journal/*", "asc"), recursive: false },
        { ...createFolderRule("recursive-root", "Journal", "asc"), recursive: true },
      ],
    };

    // Literal exact match (tier 3, score 6) beats wildcard exact match (tier 3, score 4)
    // and beats recursive match (tier 2, score 3)
    expect(resolveFolderConfig("Journal/2026", [], settings, enIndex)?.order).toBe("desc");
  });
});
