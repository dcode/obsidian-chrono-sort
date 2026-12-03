import moment from "moment/min/moment-with-locales.js";
import type { App } from "obsidian";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFolderRule, DEFAULT_SETTINGS } from "../src/defaults";
import {
  type ChronoSortPluginLike,
  ChronoSortSettingTab,
  formatRuleSummary,
} from "../src/settings-tab";
import type { ChronoSortSettings, MomentLike } from "../src/types";
import { createMockApp } from "./__mocks__/obsidian";

const realMoment = moment as unknown as MomentLike;

function flushPromises(): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, 0);
  });
}

function setupTab(initialSettings?: Partial<ChronoSortSettings>) {
  const app = createMockApp() as unknown as App;
  const saveSettings = vi.fn(async () => undefined);
  const plugin: ChronoSortPluginLike = {
    settings: {
      ...DEFAULT_SETTINGS,
      includeFolders: [],
      ...initialSettings,
    },
    saveSettings,
    getMoment: () => realMoment,
  };
  const tab = new ChronoSortSettingTab(app, plugin);
  tab.display();
  return { tab, plugin, saveSettings };
}

describe("ChronoSortSettingTab", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("formats compact rule summaries clearly", () => {
    expect(formatRuleSummary(createFolderRule("r1", "Journal", "default"))).toBe(
      "Default order · Default placement · Includes subfolders",
    );
    expect(
      formatRuleSummary({
        id: "r2",
        pattern: "Journal/[YYYY]/[MMM]",
        order: "desc",
        periodNotePlacement: "end",
        recursive: false,
        enabled: true,
      }),
    ).toBe("Descending · Period end · Folder only");
    expect(
      formatRuleSummary({
        id: "r3",
        pattern: "Meetings/[MMM]/...",
        order: "asc",
        periodNotePlacement: "start",
        recursive: true,
        enabled: true,
      }),
    ).toBe("Ascending · Period start · Includes subfolders");
  });

  it("renders general settings and updates default order, period placement, and locale", () => {
    const { tab, plugin, saveSettings } = setupTab();
    const selects = [...tab.containerEl.querySelectorAll("select")];
    expect(selects.length).toBe(3);

    const [orderSelect, periodSelect, localeSelect] = selects;
    if (!(orderSelect && periodSelect && localeSelect)) {
      throw new Error("Expected 3 general dropdowns");
    }

    // Empty state shown when no folder rules exist
    expect(tab.containerEl.querySelector(".chrono-sort-empty-state")).not.toBeNull();

    // Update default sort order
    orderSelect.value = "desc";
    orderSelect.dispatchEvent(new Event("change"));
    expect(plugin.settings.defaultOrder).toBe("desc");

    // Update period note placement
    periodSelect.value = "end";
    periodSelect.dispatchEvent(new Event("change"));
    expect(plugin.settings.periodNotePlacement).toBe("end");

    // Locale dropdown includes "auto" and moment locales
    const localeOptions = [...localeSelect.options].map((o) => o.value);
    expect(localeOptions).toContain("auto");
    expect(localeOptions).toContain("fr");
    expect(localeOptions).toContain("ja");

    localeSelect.value = "de";
    localeSelect.dispatchEvent(new Event("change"));
    expect(plugin.settings.locale).toBe("de");

    expect(saveSettings).toHaveBeenCalledTimes(3);
  });

  it("displays compact summary rows, adds/edits rules via modal, toggles enable state, and removes rules", async () => {
    const { tab, plugin, saveSettings } = setupTab({
      includeFolders: [
        { ...createFolderRule("rule-2", "", "asc"), enabled: false },
        { ...createFolderRule("rule-3", "Journal", "desc"), periodNotePlacement: "end" },
      ],
    });

    // Verify compact summary list renders both rows with appropriate labels and disabled state
    const initialRows = [...tab.containerEl.querySelectorAll(".chrono-sort-rule-row")];
    expect(initialRows).toHaveLength(2);
    expect(initialRows[0]?.querySelector(".setting-item-name")?.textContent).toBe(
      "(Empty pattern)",
    );
    expect(initialRows[0]?.classList.contains("chrono-sort-rule-disabled")).toBe(true);
    expect(initialRows[1]?.querySelector(".setting-item-name")?.textContent).toBe("Journal");
    expect(initialRows[1]?.querySelector(".setting-item-description")?.textContent).toBe(
      "Descending · Period end · Includes subfolders",
    );
    expect(initialRows[1]?.classList.contains("chrono-sort-rule-disabled")).toBe(false);

    // Click "Add folder rule" -> opens modal; nextRuleId skips colliding rule-3 and picks rule-4
    const addButton = tab.containerEl.querySelector("button.mod-cta");
    if (!(addButton instanceof HTMLButtonElement)) {
      throw new Error("Expected Add folder rule button");
    }
    addButton.click();

    const addModal = document.body.querySelector(".modal");
    expect(addModal?.querySelector(".modal-title")?.textContent).toBe("Add folder rule");

    const addPatternInput = addModal?.querySelector('input[type="text"]');
    const addSubmitBtn = addModal?.querySelector("button.mod-cta");
    if (
      !(addPatternInput instanceof HTMLInputElement && addSubmitBtn instanceof HTMLButtonElement)
    ) {
      throw new Error("Expected modal pattern input and submit button");
    }
    addPatternInput.value = "Meetings/[MMM]/...";
    addPatternInput.dispatchEvent(new Event("input"));
    addSubmitBtn.click();
    await flushPromises();

    expect(plugin.settings.includeFolders).toHaveLength(3);
    expect(plugin.settings.includeFolders[2]?.id).toBe("rule-4");
    expect(plugin.settings.includeFolders[2]?.pattern).toBe("Meetings/[MMM]/...");

    // Edit the second rule ("Journal") via the settings icon button -> opens Edit modal
    const updatedRows = [...tab.containerEl.querySelectorAll(".chrono-sort-rule-row")];
    const journalRow = updatedRows[1];
    const editBtn = journalRow?.querySelector('button[data-icon="settings"]');
    if (!(editBtn instanceof HTMLButtonElement)) {
      throw new Error("Expected Edit rule button");
    }
    editBtn.click();

    const editModal = document.body.querySelector(".modal");
    expect(editModal?.querySelector(".modal-title")?.textContent).toBe("Edit folder rule");

    const editPatternInput = editModal?.querySelector('input[type="text"]');
    const editSubmitBtn = editModal?.querySelector("button.mod-cta");
    if (
      !(editPatternInput instanceof HTMLInputElement && editSubmitBtn instanceof HTMLButtonElement)
    ) {
      throw new Error("Expected edit modal input and save button");
    }
    expect(editPatternInput.value).toBe("Journal");
    editPatternInput.value = "Journal/[YYYY]/[MMM]";
    editPatternInput.dispatchEvent(new Event("input"));
    editSubmitBtn.click();
    await flushPromises();

    expect(plugin.settings.includeFolders[1]?.pattern).toBe("Journal/[YYYY]/[MMM]");

    // Toggle enable/disable directly from the compact row
    const rowsAfterEdit = [...tab.containerEl.querySelectorAll(".chrono-sort-rule-row")];
    const editedRow = rowsAfterEdit[1];
    const toggle = editedRow?.querySelector('input[type="checkbox"]');
    if (!(toggle instanceof HTMLInputElement)) {
      throw new Error("Expected enable toggle");
    }
    toggle.checked = false;
    toggle.dispatchEvent(new Event("change"));
    expect(plugin.settings.includeFolders[1]?.enabled).toBe(false);
    expect(editedRow?.classList.contains("chrono-sort-rule-disabled")).toBe(true);

    // Remove the first rule using the trash icon button
    const removeBtn = rowsAfterEdit[0]?.querySelector('button[data-icon="trash"]');
    if (!(removeBtn instanceof HTMLButtonElement)) {
      throw new Error("Expected Remove rule button");
    }
    removeBtn.click();
    await flushPromises();

    expect(plugin.settings.includeFolders).toHaveLength(2);
    expect(plugin.settings.includeFolders[0]?.id).toBe("rule-3");
    expect(saveSettings).toHaveBeenCalled();
  });
});
