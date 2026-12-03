import { extractContextYear, parseDateFromName } from "./date-parser";
import { normalizePath, resolveFolderConfig } from "./path-matcher";
import { sortChronologicalItems } from "./sorter";
import type { ChronoSortSettings, LocaleIndex, ParsedDate, VaultItem } from "./types";

const MIN_CHRONOLOGICAL_ITEMS = 2;
const BAND_PADDING = 10_000;

export function escapeCssString(value: string): string {
  const escaped = value
    .replace(/\\/gu, "\\\\")
    .replace(/"/gu, '\\"')
    .replace(/\n/gu, "\\a ")
    .replace(/\r/gu, "\\d ");
  return `"${escaped}"`;
}

function folderRowSelector(path: string): string {
  return `.nav-folder:has(> .nav-folder-title[data-path=${escapeCssString(path)}])`;
}

function fileRowSelector(path: string): string {
  return `.nav-file:has(> .nav-file-title[data-path=${escapeCssString(path)}])`;
}

function containerSelector(parentPath: string): string {
  if (parentPath.length === 0) {
    return ".nav-folder.mod-root > .nav-folder-children";
  }
  return `${folderRowSelector(parentPath)} > .nav-folder-children`;
}

interface DatedVaultItem {
  item: VaultItem;
  name: string;
  parsed: ParsedDate;
}

function collectDatedItems(
  items: readonly VaultItem[],
  localeIndex: LocaleIndex,
  contextYear: number | undefined,
): DatedVaultItem[] {
  const dated: DatedVaultItem[] = [];
  for (const item of items) {
    const parsed = parseDateFromName(
      item.name,
      contextYear !== undefined
        ? { localeIndex, isFolder: item.isFolder, contextYear }
        : { localeIndex, isFolder: item.isFolder },
    );
    if (parsed !== null) {
      dated.push({ item, name: item.name, parsed });
    }
  }
  return dated;
}

export function buildCss(
  items: readonly VaultItem[],
  settings: ChronoSortSettings,
  localeIndex: LocaleIndex,
): string {
  const byParent = new Map<string, VaultItem[]>();
  for (const item of items) {
    const parent = normalizePath(item.parentPath);
    const existing = byParent.get(parent);
    if (existing !== undefined) {
      existing.push(item);
    } else {
      byParent.set(parent, [item]);
    }
  }

  const blocks: string[] = [];
  const sortedEntries = [...byParent.entries()].sort(([a], [b]) => a.localeCompare(b));

  for (const [parentPath, children] of sortedEntries) {
    const config = resolveFolderConfig(parentPath, children, settings, localeIndex);
    if (config === null) {
      continue;
    }

    const contextYear = extractContextYear(parentPath);
    const folders = children.filter((child) => child.isFolder);
    const files = children.filter((child) => !child.isFolder);

    const datedFolders = collectDatedItems(folders, localeIndex, contextYear);
    const datedFiles = collectDatedItems(files, localeIndex, contextYear);

    const shouldSortFolders = datedFolders.length >= MIN_CHRONOLOGICAL_ITEMS;
    const shouldSortFiles = datedFiles.length >= MIN_CHRONOLOGICAL_ITEMS;

    if (!(shouldSortFolders || shouldSortFiles)) {
      continue;
    }

    const sortedFolders = shouldSortFolders ? sortChronologicalItems(datedFolders, config) : [];
    const sortedFiles = shouldSortFiles ? sortChronologicalItems(datedFiles, config) : [];

    const nonDateFolderOrder = Math.max(BAND_PADDING, sortedFolders.length + 1);
    const fileBaseOrder = nonDateFolderOrder + BAND_PADDING;
    const nonDateFileOrder = Math.max(
      fileBaseOrder + BAND_PADDING,
      fileBaseOrder + sortedFiles.length + 1,
    );

    const container = containerSelector(parentPath);
    blocks.push(`${container} {\n  display: flex;\n  flex-direction: column;\n}`);
    blocks.push(
      `${container} > .nav-folder {\n  order: ${nonDateFolderOrder};\n}\n\n` +
        `${container} > .nav-file {\n  order: ${nonDateFileOrder};\n}`,
    );

    for (const [index, entry] of sortedFolders.entries()) {
      blocks.push(
        `${container} > ${folderRowSelector(entry.item.path)} {\n  order: ${index + 1};\n}`,
      );
    }

    for (const [index, entry] of sortedFiles.entries()) {
      blocks.push(
        `${container} > ${fileRowSelector(entry.item.path)} {\n  order: ${fileBaseOrder + index + 1};\n}`,
      );
    }
  }

  return blocks.length > 0 ? `${blocks.join("\n\n")}\n` : "";
}
