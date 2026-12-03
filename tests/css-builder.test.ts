import moment from "moment/min/moment-with-locales.js";
import { describe, expect, it } from "vitest";
import { buildCss, escapeCssString } from "../src/css-builder";
import { createFolderRule, DEFAULT_SETTINGS } from "../src/defaults";
import { buildLocaleIndex } from "../src/locale";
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

describe("css-builder", () => {
  it("escapes CSS string literals safely", () => {
    expect(escapeCssString('Journal/2026/"Dec"\\note\n\r')).toBe(
      '"Journal/2026/\\"Dec\\"\\\\note\\a \\d "',
    );
  });

  it("returns empty CSS when fewer than two chronological items exist", () => {
    const items: VaultItem[] = [
      folder("Journal/2026", "Journal"),
      folder("Journal/Misc", "Journal"),
      file("Journal/README.md", "Journal"),
    ];
    expect(buildCss(items, DEFAULT_SETTINGS, enIndex)).toBe("");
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

    const css = buildCss(items, DEFAULT_SETTINGS, enIndex);

    expect(css).toContain(
      '.nav-folder:has(> .nav-folder-title[data-path="Journal/2026"]) > .nav-folder-children {',
    );
    expect(css).toContain("display: flex;");
    expect(css).toContain("flex-direction: column;");

    // Chronological folders: January (1), December (2) < non-date folders (10000)
    expect(css).toContain(
      '.nav-folder:has(> .nav-folder-title[data-path="Journal/2026/January"]) {\n  order: 1;\n}',
    );
    expect(css).toContain(
      '.nav-folder:has(> .nav-folder-title[data-path="Journal/2026/December"]) {\n  order: 2;\n}',
    );
    expect(css).toContain("> .nav-folder {\n  order: 10000;\n}");

    // Chronological files: Q1 (20001), Q4 (20002) < non-date files (30000)
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/2026-Q1.md"]) {\n  order: 20001;\n}',
    );
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/2026-Q4.md"]) {\n  order: 20002;\n}',
    );
    expect(css).toContain("> .nav-file {\n  order: 30000;\n}");

    // Non-date items are NOT given explicit per-path order rules (they use group band defaults)
    expect(css).not.toContain('data-path="Journal/2026/Templates"');
    expect(css).not.toContain('data-path="Journal/2026/Overview.md"');
  });

  it("supports vault root containers with .nav-folder.mod-root", () => {
    const items: VaultItem[] = [folder("2026", "/"), folder("2024", "/"), folder("2025", "/")];
    const css = buildCss(items, { ...DEFAULT_SETTINGS, defaultOrder: "desc" }, enIndex);

    expect(css).toContain(".nav-folder.mod-root > .nav-folder-children {");
    expect(css).toContain(
      '.nav-folder.mod-root > .nav-folder-children > .nav-folder:has(> .nav-folder-title[data-path="2026"]) {\n  order: 1;\n}',
    );
    expect(css).toContain(
      '.nav-folder.mod-root > .nav-folder-children > .nav-folder:has(> .nav-folder-title[data-path="2025"]) {\n  order: 2;\n}',
    );
    expect(css).toContain(
      '.nav-folder.mod-root > .nav-folder-children > .nav-folder:has(> .nav-folder-title[data-path="2024"]) {\n  order: 3;\n}',
    );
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

    const css = buildCss(items, settings, enIndex);

    // Meetings/Jan ascending: 2026-01-02 before 2026-01-15
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Meetings/Jan/2026-01-02.md"]) {\n  order: 20001;\n}',
    );
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Meetings/Jan/2026-01-15.md"]) {\n  order: 20002;\n}',
    );

    // Journal/2026/Dec descending with week note at end: W49, 12-03, 12-02, 12-01
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-W49.md"]) {\n  order: 20001;\n}',
    );
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-12-03.md"]) {\n  order: 20002;\n}',
    );
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-12-02.md"]) {\n  order: 20003;\n}',
    );
    expect(css).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-12-01.md"]) {\n  order: 20004;\n}',
    );

    // Scratch is excluded by includeFolders
    expect(css).not.toContain('data-path="Scratch"');
  });

  it("sorts French localized month folders chronologically", () => {
    const items: VaultItem[] = [
      folder("Journal/2026/décembre", "Journal/2026"),
      folder("Journal/2026/février", "Journal/2026"),
      folder("Journal/2026/janvier", "Journal/2026"),
    ];
    const css = buildCss(items, DEFAULT_SETTINGS, frIndex);
    expect(css).toContain('data-path="Journal/2026/janvier"]) {\n  order: 1;\n}');
    expect(css).toContain('data-path="Journal/2026/février"]) {\n  order: 2;\n}');
    expect(css).toContain('data-path="Journal/2026/décembre"]) {\n  order: 3;\n}');
  });
});
