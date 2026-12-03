import moment from "moment/min/moment-with-locales.js";
import type { App } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { createFolderRule, DEFAULT_SETTINGS } from "../src/defaults";
import { type ChronoSortPluginLike, ChronoSortSettingTab } from "../src/settings-tab";
import type { ChronoSortSettings, MomentLike } from "../src/types";
import { createMockApp } from "./__mocks__/obsidian";

const realMoment = moment as unknown as MomentLike;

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
  it("renders general settings and updates default order, period placement, and locale", async () => {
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

  it("adds, edits, toggles, and removes folder rules cleanly", async () => {
    const { tab, plugin, saveSettings } = setupTab({
      includeFolders: [createFolderRule("rule-2", "Journal", "asc")],
    });

    // Click "Add folder rule" button -> should avoid colliding with existing rule-2
    const addButton = tab.containerEl.querySelector("button.mod-cta");
    if (!(addButton instanceof HTMLButtonElement)) {
      throw new Error("Expected Add folder rule button");
    }
    addButton.click();
    await Promise.resolve();

    expect(plugin.settings.includeFolders).toHaveLength(2);
    expect(plugin.settings.includeFolders[1]?.id).toBe("rule-3");

    // Also test collision skip: add rule-4 when rule-3 already exists, and remove rule-2 first
    const ruleCards = [...tab.containerEl.querySelectorAll(".chrono-sort-rule-item")];
    expect(ruleCards).toHaveLength(2);

    const firstCard = ruleCards[0];
    if (!firstCard) {
      throw new Error("Expected first rule card");
    }

    // Edit pattern input
    const patternInput = firstCard.querySelector('input[type="text"]');
    if (!(patternInput instanceof HTMLInputElement)) {
      throw new Error("Expected pattern text input");
    }
    patternInput.value = "Meetings/[MMM]/...";
    patternInput.dispatchEvent(new Event("input"));
    expect(plugin.settings.includeFolders[0]?.pattern).toBe("Meetings/[MMM]/...");

    // Toggle enabled and recursive checkboxes
    const toggles = [...firstCard.querySelectorAll('input[type="checkbox"]')];
    const [enabledToggle, recursiveToggle] = toggles;
    if (
      !(enabledToggle instanceof HTMLInputElement && recursiveToggle instanceof HTMLInputElement)
    ) {
      throw new Error("Expected enabled and recursive toggles");
    }
    enabledToggle.checked = false;
    enabledToggle.dispatchEvent(new Event("change"));
    expect(plugin.settings.includeFolders[0]?.enabled).toBe(false);

    recursiveToggle.checked = false;
    recursiveToggle.dispatchEvent(new Event("change"));
    expect(plugin.settings.includeFolders[0]?.recursive).toBe(false);

    // Change rule sort order and period note placement
    const ruleSelects = [...firstCard.querySelectorAll("select")];
    const [ruleOrderSelect, rulePeriodSelect] = ruleSelects;
    if (!(ruleOrderSelect && rulePeriodSelect)) {
      throw new Error("Expected rule order and period dropdowns");
    }
    ruleOrderSelect.value = "desc";
    ruleOrderSelect.dispatchEvent(new Event("change"));
    expect(plugin.settings.includeFolders[0]?.order).toBe("desc");

    rulePeriodSelect.value = "end";
    rulePeriodSelect.dispatchEvent(new Event("change"));
    expect(plugin.settings.includeFolders[0]?.periodNotePlacement).toBe("end");

    // Remove first rule using trash button
    const removeButton = firstCard.querySelector("button.extra-setting-button");
    if (!(removeButton instanceof HTMLButtonElement)) {
      throw new Error("Expected remove button");
    }
    removeButton.click();
    await Promise.resolve();

    expect(plugin.settings.includeFolders).toHaveLength(1);
    expect(plugin.settings.includeFolders[0]?.id).toBe("rule-3");

    // Adding another rule when only rule-3 exists: length+1 = 2 -> rule-2
    const addButtonAfter = tab.containerEl.querySelector("button.mod-cta");
    if (!(addButtonAfter instanceof HTMLButtonElement)) {
      throw new Error("Expected Add folder rule button");
    }
    addButtonAfter.click();
    await Promise.resolve();
    expect(plugin.settings.includeFolders[1]?.id).toBe("rule-2");

    // Adding another rule when [rule-3, rule-2] exist: length+1 = 3 collides with rule-3 -> increments to rule-4
    const addButtonThird = tab.containerEl.querySelector("button.mod-cta");
    if (!(addButtonThird instanceof HTMLButtonElement)) {
      throw new Error("Expected Add folder rule button");
    }
    addButtonThird.click();
    await Promise.resolve();
    expect(plugin.settings.includeFolders[2]?.id).toBe("rule-4");

    expect(saveSettings).toHaveBeenCalled();
  });
});
