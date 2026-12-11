// Installs the mocked Obsidian DOM helpers (setCssProps, toggleClass) on HTMLElement.
import "obsidian";
import { describe, expect, it } from "vitest";
import {
  applySortPlan,
  FILE_ORDER_PROPERTY,
  FOLDER_ORDER_PROPERTY,
  ORDER_PROPERTY,
  SORTED_CLASS,
} from "../src/explorer-dom";
import { emptySortPlan, type SortPlan } from "../src/sort-plan";
import { childrenFor, orderOf, renderChildren, renderExplorer, rowFor } from "./explorer-fixture";

function samplePlan(): SortPlan {
  const plan = emptySortPlan();
  plan.containers.set("", { folderOrder: 10000, fileOrder: 30000 });
  plan.containers.set("Journal", { folderOrder: 10000, fileOrder: 30000 });
  plan.rows.set("2026", 1);
  plan.rows.set("Journal/2026-01-02.md", 20001);
  plan.rows.set("Journal/2026-01-01.md", 20002);
  return plan;
}

function sampleExplorer(): HTMLDivElement {
  const containerEl = renderExplorer([
    {
      path: "Journal",
      children: [
        { path: "Journal/2026-01-01.md" },
        { path: "Journal/2026-01-02.md" },
        { path: "Journal/notes.md" },
      ],
    },
    { path: "2026", children: [] },
    // Collapsed folder: Obsidian has not rendered its children yet.
    { path: "Archive", children: null },
    { path: "README.md" },
  ]);

  const rootChildrenEl = childrenFor(containerEl, "");
  // A folder row whose title is missing, and file rows with no title or no data-path.
  const untitledFolderEl = document.createElement("div");
  untitledFolderEl.className = "nav-folder";
  untitledFolderEl.appendChild(renderChildren([]));
  rootChildrenEl.appendChild(untitledFolderEl);
  const untitledFileEl = document.createElement("div");
  untitledFileEl.className = "nav-file";
  rootChildrenEl.appendChild(untitledFileEl);
  const pathlessFileEl = document.createElement("div");
  pathlessFileEl.className = "nav-file";
  const pathlessTitleEl = document.createElement("div");
  pathlessTitleEl.className = "nav-file-title";
  pathlessFileEl.appendChild(pathlessTitleEl);
  rootChildrenEl.appendChild(pathlessFileEl);

  return containerEl;
}

describe("explorer-dom", () => {
  it("marks sorted containers and sets per-row order properties", () => {
    const containerEl = sampleExplorer();
    applySortPlan(containerEl, samplePlan());

    const rootChildrenEl = childrenFor(containerEl, "");
    expect(rootChildrenEl.classList.contains(SORTED_CLASS)).toBe(true);
    expect(rootChildrenEl.style.getPropertyValue(FOLDER_ORDER_PROPERTY)).toBe("10000");
    expect(rootChildrenEl.style.getPropertyValue(FILE_ORDER_PROPERTY)).toBe("30000");

    const journalChildrenEl = childrenFor(containerEl, "Journal");
    expect(journalChildrenEl.classList.contains(SORTED_CLASS)).toBe(true);

    // A folder the plan does not cover stays unsorted.
    expect(childrenFor(containerEl, "2026").classList.contains(SORTED_CLASS)).toBe(false);

    expect(orderOf(rowFor(containerEl, "2026"))).toBe("1");
    expect(orderOf(rowFor(containerEl, "Journal/2026-01-02.md"))).toBe("20001");
    expect(orderOf(rowFor(containerEl, "Journal/2026-01-01.md"))).toBe("20002");
    expect(orderOf(rowFor(containerEl, "Journal/notes.md"))).toBe("");
    expect(orderOf(rowFor(containerEl, "README.md"))).toBe("");
    expect(orderOf(rowFor(containerEl, "Archive"))).toBe("");
  });

  it("is idempotent and clears stale state when the plan changes", () => {
    const containerEl = sampleExplorer();
    applySortPlan(containerEl, samplePlan());
    applySortPlan(containerEl, samplePlan());
    expect(orderOf(rowFor(containerEl, "Journal/2026-01-02.md"))).toBe("20001");

    applySortPlan(containerEl, emptySortPlan());

    expect(containerEl.querySelectorAll(`.${SORTED_CLASS}`)).toHaveLength(0);
    const rootChildrenEl = childrenFor(containerEl, "");
    expect(rootChildrenEl.style.getPropertyValue(FOLDER_ORDER_PROPERTY)).toBe("");
    expect(rootChildrenEl.style.getPropertyValue(FILE_ORDER_PROPERTY)).toBe("");
    for (const rowEl of Array.from(containerEl.querySelectorAll<HTMLElement>(".nav-file"))) {
      expect(rowEl.style.getPropertyValue(ORDER_PROPERTY)).toBe("");
    }
    expect(orderOf(rowFor(containerEl, "2026"))).toBe("");
  });
});
