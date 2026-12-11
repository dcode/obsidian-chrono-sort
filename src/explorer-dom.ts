import type { SortPlan } from "./sort-plan";

/** Class on a `.nav-folder-children` element whose rows Chrono Sort orders (see styles.css). */
export const SORTED_CLASS = "chrono-sort-sorted";
/** Per-row flex order for a dated folder or file. */
export const ORDER_PROPERTY = "--chrono-sort-order";
/** Flex order for undated folders in a sorted container. */
export const FOLDER_ORDER_PROPERTY = "--chrono-sort-folder-order";
/** Flex order for undated files in a sorted container. */
export const FILE_ORDER_PROPERTY = "--chrono-sort-file-order";

function childWithClass(parent: HTMLElement, className: string): HTMLElement | null {
  return parent.querySelector<HTMLElement>(`:scope > .${className}`);
}

function titlePath(rowEl: HTMLElement, titleClass: string): string | null {
  const titleEl = childWithClass(rowEl, titleClass);
  return titleEl?.dataset["path"] ?? null;
}

/** Sets or clears (with "") one custom property, skipping writes that would change nothing. */
function setProperty(el: HTMLElement, name: string, value: string): void {
  if (el.style.getPropertyValue(name) !== value) {
    el.setCssProps({ [name]: value });
  }
}

function folderPath(folderEl: HTMLElement): string | null {
  if (folderEl.classList.contains("mod-root")) {
    return "";
  }
  return titlePath(folderEl, "nav-folder-title");
}

function rowPath(rowEl: HTMLElement): string | null {
  const titleClass = rowEl.classList.contains("nav-folder") ? "nav-folder-title" : "nav-file-title";
  return titlePath(rowEl, titleClass);
}

/**
 * Applies a sort plan to one File Explorer's DOM. Folders and files the plan does not cover
 * have any earlier Chrono Sort class or properties removed, so this also clears stale state.
 */
export function applySortPlan(rootEl: HTMLElement, plan: SortPlan): void {
  for (const folderEl of Array.from(rootEl.querySelectorAll<HTMLElement>(".nav-folder"))) {
    const childrenEl = childWithClass(folderEl, "nav-folder-children");
    if (childrenEl === null) {
      continue;
    }
    const path = folderPath(folderEl);
    const container = path === null ? undefined : plan.containers.get(path);
    childrenEl.toggleClass(SORTED_CLASS, container !== undefined);
    setProperty(
      childrenEl,
      FOLDER_ORDER_PROPERTY,
      container === undefined ? "" : String(container.folderOrder),
    );
    setProperty(
      childrenEl,
      FILE_ORDER_PROPERTY,
      container === undefined ? "" : String(container.fileOrder),
    );
  }

  const rows = rootEl.querySelectorAll<HTMLElement>(".nav-folder:not(.mod-root), .nav-file");
  for (const rowEl of Array.from(rows)) {
    const path = rowPath(rowEl);
    const order = path === null ? undefined : plan.rows.get(path);
    setProperty(rowEl, ORDER_PROPERTY, order === undefined ? "" : String(order));
  }
}
