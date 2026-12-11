import { extractContextYear, parseDateFromName } from "./date-parser";
import { normalizePath, resolveFolderConfig } from "./path-matcher";
import { sortChronologicalItems } from "./sorter";
import type { ChronoSortSettings, LocaleIndex, ParsedDate, VaultItem } from "./types";

const MIN_CHRONOLOGICAL_ITEMS = 2;
const BAND_PADDING = 10_000;

/** Flex `order` values for one File Explorer folder whose children Chrono Sort reorders. */
export interface ContainerSortPlan {
  /** Order for child folders without a recognised date. */
  folderOrder: number;
  /** Order for child files without a recognised date. */
  fileOrder: number;
}

/** Display-only ordering for the File Explorer, keyed by vault path. */
export interface SortPlan {
  /** Sorted folders, keyed by normalised folder path ("" for the vault root). */
  containers: Map<string, ContainerSortPlan>;
  /** Explicit order for each dated child of a sorted folder, keyed by its vault path. */
  rows: Map<string, number>;
}

export function emptySortPlan(): SortPlan {
  return { containers: new Map(), rows: new Map() };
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

export function buildSortPlan(
  items: readonly VaultItem[],
  settings: ChronoSortSettings,
  localeIndex: LocaleIndex,
): SortPlan {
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

  const plan = emptySortPlan();

  for (const [parentPath, children] of byParent) {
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

    const folderOrder = Math.max(BAND_PADDING, sortedFolders.length + 1);
    const fileBaseOrder = folderOrder + BAND_PADDING;
    const fileOrder = Math.max(
      fileBaseOrder + BAND_PADDING,
      fileBaseOrder + sortedFiles.length + 1,
    );

    plan.containers.set(parentPath, { folderOrder, fileOrder });

    for (const [index, entry] of sortedFolders.entries()) {
      plan.rows.set(entry.item.path, index + 1);
    }

    for (const [index, entry] of sortedFiles.entries()) {
      plan.rows.set(entry.item.path, fileBaseOrder + index + 1);
    }
  }

  return plan;
}
