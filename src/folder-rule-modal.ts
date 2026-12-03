import { type App, Modal, Setting } from "obsidian";
import type { FolderRule, RulePeriodNotePlacement, RuleSortOrder } from "./types";

export type FolderRuleModalMode = "add" | "edit";

export interface FolderRuleModalOptions {
  mode: FolderRuleModalMode;
  initialRule: FolderRule;
  onSubmit: (rule: FolderRule) => void | Promise<void>;
}

export class FolderRuleModal extends Modal {
  private readonly mode: FolderRuleModalMode;
  private readonly draft: FolderRule;
  private readonly onSubmit: (rule: FolderRule) => void | Promise<void>;

  constructor(app: App, options: FolderRuleModalOptions) {
    super(app);
    this.mode = options.mode;
    this.draft = { ...options.initialRule };
    this.onSubmit = options.onSubmit;
  }

  override onOpen(): void {
    this.setTitle(this.mode === "add" ? "Add folder rule" : "Edit folder rule");

    const { contentEl } = this;
    contentEl.empty();

    const errorEl = contentEl.createEl("p", { cls: "chrono-sort-modal-error" });

    new Setting(contentEl)
      .setName("Folder pattern")
      .setDesc("Folder path, wildcard (*, **, ...), or date tokens ([YYYY], [MMM], [YYYY-MM-DD]).")
      .addText((text) =>
        text
          .setPlaceholder("Journal/[YYYY]/[MMM]")
          .setValue(this.draft.pattern)
          .onChange((value) => {
            this.draft.pattern = value;
            if (value.trim().length > 0) {
              errorEl.textContent = "";
            }
          }),
      );

    // Place validation message directly beneath the folder pattern input.
    contentEl.appendChild(errorEl);

    new Setting(contentEl)
      .setName("Sort order")
      .setDesc("Override the default chronological sort direction for matching folders.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("default", "Use default")
          .addOption("asc", "Ascending (oldest first)")
          .addOption("desc", "Descending (newest first)")
          .setValue(this.draft.order)
          .onChange((value) => {
            this.draft.order = value as RuleSortOrder;
          }),
      );

    new Setting(contentEl)
      .setName("Period note placement")
      .setDesc("Override whether week, month, and quarter notes appear at the start or end.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("default", "Use default")
          .addOption("start", "Beginning of period")
          .addOption("end", "End of period")
          .setValue(this.draft.periodNotePlacement)
          .onChange((value) => {
            this.draft.periodNotePlacement = value as RulePeriodNotePlacement;
          }),
      );

    new Setting(contentEl)
      .setName("Include subfolders")
      .setDesc("Apply this rule recursively to nested subfolders beneath matching folders.")
      .addToggle((toggle) =>
        toggle.setValue(this.draft.recursive).onChange((value) => {
          this.draft.recursive = value;
        }),
      );

    new Setting(contentEl)
      .setName("Enabled")
      .setDesc("Temporarily disable this rule without removing it.")
      .addToggle((toggle) =>
        toggle.setValue(this.draft.enabled).onChange((value) => {
          this.draft.enabled = value;
        }),
      );

    new Setting(contentEl)
      .addButton((button) =>
        button.setButtonText("Cancel").onClick(() => {
          this.close();
        }),
      )
      .addButton((button) =>
        button
          .setButtonText(this.mode === "add" ? "Add rule" : "Save changes")
          .setCta()
          .onClick(async () => {
            const trimmedPattern = this.draft.pattern.trim();
            if (trimmedPattern.length === 0) {
              errorEl.textContent = "Folder pattern is required.";
              return;
            }
            await this.onSubmit({
              ...this.draft,
              pattern: trimmedPattern,
            });
            this.close();
          }),
      );
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}
