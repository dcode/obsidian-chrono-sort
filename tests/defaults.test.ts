import { describe, expect, it } from "vitest";
import { createFolderRule, DEFAULT_SETTINGS, sanitizeSettings } from "../src/defaults";

describe("defaults", () => {
  it("creates folder rules with sensible defaults", () => {
    expect(createFolderRule("rule-1")).toEqual({
      id: "rule-1",
      pattern: "",
      order: "default",
      periodNotePlacement: "default",
      recursive: true,
      enabled: true,
    });

    expect(createFolderRule("rule-2", "Journal/[YYYY]", "desc")).toEqual({
      id: "rule-2",
      pattern: "Journal/[YYYY]",
      order: "desc",
      periodNotePlacement: "default",
      recursive: true,
      enabled: true,
    });
  });

  it("returns default settings when raw data is null, primitive, or array", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("invalid")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings([])).toEqual(DEFAULT_SETTINGS);
  });

  it("sanitizes valid settings cleanly", () => {
    const result = sanitizeSettings({
      defaultOrder: "desc",
      periodNotePlacement: "end",
      locale: " fr ",
      includeFolders: [
        {
          id: "journal",
          pattern: "Journal/[MMM]/[YYYY-MM-DD]",
          order: "desc",
          periodNotePlacement: "end",
          recursive: false,
          enabled: true,
        },
        {
          id: "meetings",
          pattern: "Meetings/[MMM]/...",
          order: "asc",
          periodNotePlacement: "start",
          recursive: true,
          enabled: false,
        },
      ],
    });

    expect(result).toEqual({
      defaultOrder: "desc",
      periodNotePlacement: "end",
      locale: "fr",
      includeFolders: [
        {
          id: "journal",
          pattern: "Journal/[MMM]/[YYYY-MM-DD]",
          order: "desc",
          periodNotePlacement: "end",
          recursive: false,
          enabled: true,
        },
        {
          id: "meetings",
          pattern: "Meetings/[MMM]/...",
          order: "asc",
          periodNotePlacement: "start",
          recursive: true,
          enabled: false,
        },
      ],
    });
  });

  it("falls back gracefully for malformed fields and drops non-object rules", () => {
    const result = sanitizeSettings({
      defaultOrder: "sideways",
      periodNotePlacement: "middle",
      locale: "   ",
      includeFolders: [
        null,
        "bad-rule",
        {
          id: "",
          pattern: 123,
          order: "invalid",
          periodNotePlacement: "invalid",
          recursive: "yes",
          enabled: 1,
        },
        {
          pattern: "Notes",
          order: "default",
          periodNotePlacement: "default",
        },
      ],
    });

    expect(result).toEqual({
      defaultOrder: "asc",
      periodNotePlacement: "start",
      locale: "auto",
      includeFolders: [
        {
          id: "rule-3",
          pattern: "",
          order: "default",
          periodNotePlacement: "default",
          recursive: true,
          enabled: true,
        },
        {
          id: "rule-4",
          pattern: "Notes",
          order: "default",
          periodNotePlacement: "default",
          recursive: true,
          enabled: true,
        },
      ],
    });
  });

  it("handles non-array includeFolders", () => {
    const result = sanitizeSettings({
      defaultOrder: "asc",
      periodNotePlacement: "start",
      locale: "en",
      includeFolders: "not-an-array",
    });

    expect(result.includeFolders).toEqual([]);
  });
});
