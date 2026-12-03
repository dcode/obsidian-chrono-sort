import type { App } from "obsidian";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFolderRule } from "../src/defaults";
import { FolderRuleModal } from "../src/folder-rule-modal";
import type { FolderRule } from "../src/types";
import { createMockApp } from "./__mocks__/obsidian";

describe("FolderRuleModal", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("validates required pattern, updates all fields, and submits trimmed rule in add mode", async () => {
    const app = createMockApp() as unknown as App;
    const submitted: FolderRule[] = [];
    const onSubmit = vi.fn(async (rule: FolderRule) => {
      submitted.push(rule);
    });

    const modal = new FolderRuleModal(app, {
      mode: "add",
      initialRule: createFolderRule("rule-1"),
      onSubmit,
    });
    modal.open();

    expect(modal.titleEl.textContent).toBe("Add folder rule");

    const ctaButton = modal.contentEl.querySelector("button.mod-cta");
    if (!(ctaButton instanceof HTMLButtonElement)) {
      throw new Error("Expected Add rule CTA button");
    }
    expect(ctaButton.textContent).toBe("Add rule");

    // Submitting with blank pattern displays validation error and stays open
    ctaButton.click();
    await Promise.resolve();
    const errorEl = modal.contentEl.querySelector(".chrono-sort-modal-error");
    expect(errorEl?.textContent).toBe("Folder pattern is required.");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.body.contains(modal.containerEl)).toBe(true);

    // Entering whitespace keeps the error until non-empty input is provided
    const patternInput = modal.contentEl.querySelector('input[type="text"]');
    if (!(patternInput instanceof HTMLInputElement)) {
      throw new Error("Expected pattern input");
    }
    patternInput.value = "   ";
    patternInput.dispatchEvent(new Event("input"));
    expect(errorEl?.textContent).toBe("Folder pattern is required.");

    // Entering a valid pattern clears the validation error
    patternInput.value = "  Journal/[YYYY]/[MMM]  ";
    patternInput.dispatchEvent(new Event("input"));
    expect(errorEl?.textContent).toBe("");

    // Change sort order and period note placement
    const [orderSelect, periodSelect] = [...modal.contentEl.querySelectorAll("select")];
    if (!(orderSelect && periodSelect)) {
      throw new Error("Expected order and period dropdowns");
    }
    orderSelect.value = "desc";
    orderSelect.dispatchEvent(new Event("change"));

    periodSelect.value = "end";
    periodSelect.dispatchEvent(new Event("change"));

    // Toggle recursive and enabled
    const [recursiveToggle, enabledToggle] = [
      ...modal.contentEl.querySelectorAll('input[type="checkbox"]'),
    ];
    if (
      !(recursiveToggle instanceof HTMLInputElement && enabledToggle instanceof HTMLInputElement)
    ) {
      throw new Error("Expected recursive and enabled toggles");
    }
    recursiveToggle.checked = false;
    recursiveToggle.dispatchEvent(new Event("change"));

    enabledToggle.checked = false;
    enabledToggle.dispatchEvent(new Event("change"));

    // Submit valid rule
    ctaButton.click();
    await Promise.resolve();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(submitted).toEqual([
      {
        id: "rule-1",
        pattern: "Journal/[YYYY]/[MMM]",
        order: "desc",
        periodNotePlacement: "end",
        recursive: false,
        enabled: false,
      },
    ]);
    expect(document.body.contains(modal.containerEl)).toBe(false);
    expect(modal.contentEl.innerHTML).toBe("");
  });

  it("edits an existing rule without mutating the original when cancelled", () => {
    const app = createMockApp() as unknown as App;
    const original: FolderRule = {
      id: "rule-1",
      pattern: "Meetings/[MMM]/...",
      order: "asc",
      periodNotePlacement: "start",
      recursive: true,
      enabled: true,
    };
    const onSubmit = vi.fn();

    const modal = new FolderRuleModal(app, {
      mode: "edit",
      initialRule: original,
      onSubmit,
    });
    modal.open();

    expect(modal.titleEl.textContent).toBe("Edit folder rule");

    const ctaButton = modal.contentEl.querySelector("button.mod-cta");
    expect(ctaButton?.textContent).toBe("Save changes");

    const patternInput = modal.contentEl.querySelector('input[type="text"]');
    if (!(patternInput instanceof HTMLInputElement)) {
      throw new Error("Expected pattern input");
    }
    patternInput.value = "Modified/Path";
    patternInput.dispatchEvent(new Event("input"));

    // Click Cancel (first button)
    const cancelButton = [...modal.contentEl.querySelectorAll("button")].find(
      (btn) => btn.textContent === "Cancel",
    );
    if (!(cancelButton instanceof HTMLButtonElement)) {
      throw new Error("Expected Cancel button");
    }
    cancelButton.click();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(original.pattern).toBe("Meetings/[MMM]/...");
    expect(document.body.contains(modal.containerEl)).toBe(false);
  });
});
