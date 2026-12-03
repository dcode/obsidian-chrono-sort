import { type App, PluginSettingTab, Setting } from "obsidian";
import { createFolderRule } from "./defaults";
import { getAvailableLocales } from "./locale";
import type {
  ChronoSortSettings,
  FolderRule,
  MomentLike,
  PeriodNotePlacement,
  RulePeriodNotePlacement,
  RuleSortOrder,
  SortOrder,
} from "./types";

export interface ChronoSortPluginLike {
  settings: ChronoSortSettings;
  saveSettings(): Promise<void>;
  getMoment(): MomentLike | undefined;
}

function nextRuleId(existing: readonly FolderRule[]): string {
  const usedIds = new Set(existing.map((rule) => rule.id));
  let counter = existing.length + 1;
  while (usedIds.has(`rule-${counter}`)) {
    counter += 1;
  }
  return `rule-${counter}`;
}

export class ChronoSortSettingTab extends PluginSettingTab {
  private readonly plugin: ChronoSortPluginLike;

  constructor(app: App, plugin: ChronoSortPluginLike) {
    super(app, plugin as never);
    this.plugin = plugin;
  }

  override display(): void {
    const { containerEl } = this;
    containerEl.empty();

    this.renderGeneralSettings(containerEl);
    this.renderIncludeFoldersSection(containerEl);
  }

  private renderGeneralSettings(containerEl: HTMLElement): void {
    new Setting(containerEl).setName("Chrono Sort").setHeading();

    new Setting(containerEl)
      .setName("Default sort order")
      .setDesc(
        "Default chronological direction applied to sorted folders unless overridden by a folder rule.",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("asc", "Ascending (oldest first)")
          .addOption("desc", "Descending (newest first)")
          .setValue(this.plugin.settings.defaultOrder)
          .onChange(async (value) => {
            this.plugin.settings.defaultOrder = value as SortOrder;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Period note placement")
      .setDesc(
        "Place week, month, and quarter notes at the beginning or end of their time period. Example: with descending order and 'End of period', 2026-W49 appears above 2026-12-03, 2026-12-02, 2026-12-01.",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("start", "Beginning of period")
          .addOption("end", "End of period")
          .setValue(this.plugin.settings.periodNotePlacement)
          .onChange(async (value) => {
            this.plugin.settings.periodNotePlacement = value as PeriodNotePlacement;
            await this.plugin.saveSettings();
          }),
      );

    const locales = getAvailableLocales(this.plugin.getMoment());
    new Setting(containerEl)
      .setName("Date locale")
      .setDesc(
        "Locale used to recognize localized month names via Obsidian's built-in Moment.js. English is always supported as a fallback.",
      )
      .addDropdown((dropdown) => {
        dropdown.addOption("auto", "Auto (Obsidian language)");
        for (const localeCode of locales) {
          dropdown.addOption(localeCode, localeCode);
        }
        dropdown.setValue(this.plugin.settings.locale).onChange(async (value) => {
          this.plugin.settings.locale = value;
          await this.plugin.saveSettings();
        });
      });
  }

  private renderIncludeFoldersSection(containerEl: HTMLElement): void {
    new Setting(containerEl)
      .setName("Include folders")
      .setDesc(
        "When empty, Chrono Sort applies to all folders in your vault. Add rules to limit sorting to specific folders or patterns (e.g. Meetings/[MMM]/..., Journal/[YYYY]/..., Journal/[MMM]/[YYYY-MM-DD]).",
      )
      .setHeading()
      .addButton((button) =>
        button
          .setButtonText("Add folder rule")
          .setCta()
          .onClick(async () => {
            const id = nextRuleId(this.plugin.settings.includeFolders);
            this.plugin.settings.includeFolders.push(createFolderRule(id));
            await this.plugin.saveSettings();
            this.display();
          }),
      );

    if (this.plugin.settings.includeFolders.length === 0) {
      containerEl.createEl("p", {
        cls: "chrono-sort-empty-state",
        text: "No folder rules configured. Chrono Sort currently applies to all vault folders using the default settings above.",
      });
      return;
    }

    for (const [index, rule] of this.plugin.settings.includeFolders.entries()) {
      this.renderFolderRule(containerEl, rule, index);
    }
  }

  private renderFolderRule(containerEl: HTMLElement, rule: FolderRule, index: number): void {
    const ruleContainer = containerEl.createDiv({ cls: "chrono-sort-rule-item" });

    new Setting(ruleContainer)
      .setName(`Folder pattern #${index + 1}`)
      .setDesc("Folder path, wildcard (*, **, ...), or date tokens ([YYYY], [MMM], [YYYY-MM-DD]).")
      .addText((text) =>
        text
          .setPlaceholder("Journal/[YYYY]/[MMM]")
          .setValue(rule.pattern)
          .onChange(async (value) => {
            rule.pattern = value;
            await this.plugin.saveSettings();
          }),
      )
      .addToggle((toggle) =>
        toggle
          .setTooltip("Enable or disable this rule")
          .setValue(rule.enabled)
          .onChange(async (value) => {
            rule.enabled = value;
            await this.plugin.saveSettings();
          }),
      )
      .addExtraButton((button) =>
        button
          .setIcon("trash")
          .setTooltip("Remove rule")
          .onClick(async () => {
            this.plugin.settings.includeFolders.splice(index, 1);
            await this.plugin.saveSettings();
            this.display();
          }),
      );

    new Setting(ruleContainer).setName("Sort order").addDropdown((dropdown) =>
      dropdown
        .addOption("default", "Use default")
        .addOption("asc", "Ascending (oldest first)")
        .addOption("desc", "Descending (newest first)")
        .setValue(rule.order)
        .onChange(async (value) => {
          rule.order = value as RuleSortOrder;
          await this.plugin.saveSettings();
        }),
    );

    new Setting(ruleContainer).setName("Period note placement").addDropdown((dropdown) =>
      dropdown
        .addOption("default", "Use default")
        .addOption("start", "Beginning of period")
        .addOption("end", "End of period")
        .setValue(rule.periodNotePlacement)
        .onChange(async (value) => {
          rule.periodNotePlacement = value as RulePeriodNotePlacement;
          await this.plugin.saveSettings();
        }),
    );

    new Setting(ruleContainer)
      .setName("Include subfolders")
      .setDesc("Apply this rule recursively to nested subfolders beneath matching folders.")
      .addToggle((toggle) =>
        toggle.setValue(rule.recursive).onChange(async (value) => {
          rule.recursive = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}
