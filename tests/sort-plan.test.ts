import moment from "moment/min/moment-with-locales.js";
import { describe, expect, it } from "vitest";
import { createFolderRule, DEFAULT_SETTINGS } from "../src/defaults";
import { buildLocaleIndex } from "../src/locale";
import { buildSortPlan, emptySortPlan } from "../src/sort-plan";
import type { ChronoSortSettings, MomentLike, VaultItem } from "../src/types";

const realMoment = moment as unknown as MomentLike;
const enIndex = buildLocaleIndex(realMoment, "en");
const frIndex = buildLocaleIndex(realMoment, "fr");

function folder(path: string, parentPath: string): VaultItem {
  const name = path.split("/").at(-1) ?? path;
  return { path, name, parentPath, isFolder: true };
}

function file(path: string, parentPath: string): VaultItem {
  const name = path.split("/").at(-1) ?? path;
  return { path, name, parentPath, isFolder: false };
}

describe("sort-plan", () => {
  it("creates an empty plan", () => {
    const plan = emptySortPlan();
    expect(plan.containers.size).toBe(0);
    expect(plan.rows.size).toBe(0);
  });

  it("returns an empty plan when fewer than two chronological items exist", () => {
    const items: VaultItem[] = [
      folder("Journal/2026", "Journal"),
      folder("Journal/Misc", "Journal"),
      file("Journal/README.md", "Journal"),
    ];
    const plan = buildSortPlan(items, DEFAULT_SETTINGS, enIndex);
    expect(plan.containers.size).toBe(0);
    expect(plan.rows.size).toBe(0);
  });

  it("sorts folders above files and places non-date items after chronological items in each group", () => {
    const items: VaultItem[] = [
      folder("Journal/2026/December", "Journal/2026"),
      folder("Journal/2026/January", "Journal/2026"),
      folder("Journal/2026/Templates", "Journal/2026"),
      file("Journal/2026/2026-Q4.md", "Journal/2026"),
      file("Journal/2026/2026-Q1.md", "Journal/2026"),
      file("Journal/2026/Overview.md", "Journal/2026"),
    ];

    const plan = buildSortPlan(items, DEFAULT_SETTINGS, enIndex);

    // Non-date folders (10000) follow dated folders; non-date files (30000) follow dated files.
    expect(plan.containers.get("Journal/2026")).toEqual({ folderOrder: 10000, fileOrder: 30000 });

    expect(plan.rows.get("Journal/2026/January")).toBe(1);
    expect(plan.rows.get("Journal/2026/December")).toBe(2);
    expect(plan.rows.get("Journal/2026/2026-Q1.md")).toBe(20001);
    expect(plan.rows.get("Journal/2026/2026-Q4.md")).toBe(20002);

    // Non-date items get no explicit order; they use their container's defaults.
    expect(plan.rows.has("Journal/2026/Templates")).toBe(false);
    expect(plan.rows.has("Journal/2026/Overview.md")).toBe(false);
  });

  it("keys the vault root container by an empty path", () => {
    const items: VaultItem[] = [folder("2026", "/"), folder("2024", "/"), folder("2025", "/")];
    const plan = buildSortPlan(items, { ...DEFAULT_SETTINGS, defaultOrder: "desc" }, enIndex);

    expect(plan.containers.has("")).toBe(true);
    expect(plan.rows.get("2026")).toBe(1);
    expect(plan.rows.get("2025")).toBe(2);
    expect(plan.rows.get("2024")).toBe(3);
  });

  it("handles mixed per-folder rules (Meetings ascending, Journal/2026/Dec descending with week at end)", () => {
    const settings: ChronoSortSettings = {
      defaultOrder: "asc",
      periodNotePlacement: "start",
      locale: "en",
      includeFolders: [
        { ...createFolderRule("m", "Meetings/[MMM]/...", "asc"), recursive: false },
        {
          ...createFolderRule("j-daily", "Journal/[YYYY]/[MMM]", "desc"),
          periodNotePlacement: "end",
          recursive: false,
        },
      ],
    };

    const items: VaultItem[] = [
      // Meetings/Jan: should sort ascending
      file("Meetings/Jan/2026-01-15.md", "Meetings/Jan"),
      file("Meetings/Jan/2026-01-02.md", "Meetings/Jan"),
      // Journal/2026/Dec: should sort descending with week note at end
      file("Journal/2026/Dec/2026-12-01.md", "Journal/2026/Dec"),
      file("Journal/2026/Dec/2026-12-02.md", "Journal/2026/Dec"),
      file("Journal/2026/Dec/2026-12-03.md", "Journal/2026/Dec"),
      file("Journal/2026/Dec/2026-W49.md", "Journal/2026/Dec"),
      // Unlisted folder: should NOT be sorted
      folder("Scratch/December", "Scratch"),
      folder("Scratch/January", "Scratch"),
    ];

    const plan = buildSortPlan(items, settings, enIndex);

    // Meetings/Jan ascending: 2026-01-02 before 2026-01-15
    expect(plan.rows.get("Meetings/Jan/2026-01-02.md")).toBe(20001);
    expect(plan.rows.get("Meetings/Jan/2026-01-15.md")).toBe(20002);

    // Journal/2026/Dec descending with week note at end: W49, 12-03, 12-02, 12-01
    expect(plan.rows.get("Journal/2026/Dec/2026-W49.md")).toBe(20001);
    expect(plan.rows.get("Journal/2026/Dec/2026-12-03.md")).toBe(20002);
    expect(plan.rows.get("Journal/2026/Dec/2026-12-02.md")).toBe(20003);
    expect(plan.rows.get("Journal/2026/Dec/2026-12-01.md")).toBe(20004);

    // Scratch is excluded by includeFolders
    expect(plan.containers.has("Scratch")).toBe(false);
    expect(plan.rows.has("Scratch/December")).toBe(false);
  });

  it("sorts French localized month folders chronologically", () => {
    const items: VaultItem[] = [
      folder("Journal/2026/décembre", "Journal/2026"),
      folder("Journal/2026/février", "Journal/2026"),
      folder("Journal/2026/janvier", "Journal/2026"),
    ];
    const plan = buildSortPlan(items, DEFAULT_SETTINGS, frIndex);
    expect(plan.rows.get("Journal/2026/janvier")).toBe(1);
    expect(plan.rows.get("Journal/2026/février")).toBe(2);
    expect(plan.rows.get("Journal/2026/décembre")).toBe(3);
  });
});
