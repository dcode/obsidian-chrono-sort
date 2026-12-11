/** Builds a minimal File Explorer DOM tree in the shape Obsidian renders. */

export interface FixtureNode {
  path: string;
  /** Present for folders; omitted for files. `null` renders a collapsed folder with no children element. */
  children?: FixtureNode[] | null;
}

function div(className: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}

function renderNode(node: FixtureNode): HTMLDivElement {
  if (node.children === undefined) {
    const fileEl = div("tree-item nav-file");
    const titleEl = div("tree-item-self nav-file-title");
    titleEl.dataset["path"] = node.path;
    fileEl.appendChild(titleEl);
    return fileEl;
  }

  const folderEl = div("tree-item nav-folder");
  const titleEl = div("tree-item-self nav-folder-title");
  titleEl.dataset["path"] = node.path;
  folderEl.appendChild(titleEl);
  if (node.children !== null) {
    folderEl.appendChild(renderChildren(node.children));
  }
  return folderEl;
}

export function renderChildren(nodes: readonly FixtureNode[]): HTMLDivElement {
  const childrenEl = div("tree-item-children nav-folder-children");
  for (const node of nodes) {
    childrenEl.appendChild(renderNode(node));
  }
  return childrenEl;
}

/** Returns the explorer's container element, with a `.nav-folder.mod-root` holding `nodes`. */
export function renderExplorer(nodes: readonly FixtureNode[]): HTMLDivElement {
  const containerEl = div("workspace-leaf-content");
  const rootEl = div("nav-folder mod-root");
  const rootTitleEl = div("nav-folder-title");
  rootTitleEl.dataset["path"] = "/";
  rootEl.appendChild(rootTitleEl);
  rootEl.appendChild(renderChildren(nodes));
  containerEl.appendChild(rootEl);
  return containerEl;
}

function titleFor(containerEl: HTMLElement, path: string): HTMLElement {
  for (const el of Array.from(containerEl.querySelectorAll<HTMLElement>("[data-path]"))) {
    if (el.dataset["path"] === path) {
      return el;
    }
  }
  throw new Error(`No explorer row for ${path}`);
}

/** The `.nav-folder` or `.nav-file` row for a vault path. */
export function rowFor(containerEl: HTMLElement, path: string): HTMLElement {
  const rowEl = titleFor(containerEl, path).parentElement;
  if (rowEl === null) {
    throw new Error(`Detached row for ${path}`);
  }
  return rowEl;
}

/** The `.nav-folder-children` element of the folder at a vault path ("" for the root). */
export function childrenFor(containerEl: HTMLElement, path: string): HTMLElement {
  const folderEl =
    path === "" ? containerEl.querySelector<HTMLElement>(".mod-root") : rowFor(containerEl, path);
  const childrenEl = folderEl?.querySelector<HTMLElement>(":scope > .nav-folder-children");
  if (childrenEl === null || childrenEl === undefined) {
    throw new Error(`No children element for ${path}`);
  }
  return childrenEl;
}

export function orderOf(el: HTMLElement): string {
  return el.style.getPropertyValue("--chrono-sort-order");
}
