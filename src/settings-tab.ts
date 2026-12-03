import { type App, PluginSettingTab, Setting } from "obsidian";
import { createFolderRule } from "./defaults";
import { FolderRuleModal } from "./folder-rule-modal";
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

const ORDER_LABELS: Readonly<Record<RuleSortOrder, string>> = {
  default: "Default order",
  asc: "Ascending",
  desc: "Descending",
};

const PLACEMENT_LABELS: Readonly<Record<RulePeriodNotePlacement, string>> = {
  default: "Default placement",
  start: "Period start",
  end: "Period end",
};

export function formatRuleSummary(rule: FolderRule): string {
  const scopeLabel = rule.recursive ? "Includes subfolders" : "Folder only";
  return `${ORDER_LABELS[rule.order]} · ${PLACEMENT_LABELS[rule.periodNotePlacement]} · ${scopeLabel}`;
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
          .onClick(() => {
            const id = nextRuleId(this.plugin.settings.includeFolders);
            const modal = new FolderRuleModal(this.app, {
              mode: "add",
              initialRule: createFolderRule(id),
              onSubmit: async (rule) => {
                this.plugin.settings.includeFolders.push(rule);
                await this.plugin.saveSettings();
                this.display();
              },
            });
            modal.open();
          }),
      );

    if (this.plugin.settings.includeFolders.length === 0) {
      containerEl.createEl("p", {
        cls: "chrono-sort-empty-state",
        text: "No folder rules configured. Chrono Sort currently applies to all vault folders using the default settings above.",
      });
      return;
    }

    const listEl = containerEl.createDiv({ cls: "chrono-sort-rules-list" });
    for (const [index, rule] of this.plugin.settings.includeFolders.entries()) {
      this.renderFolderRuleRow(listEl, rule, index);
    }
  }

  private renderFolderRuleRow(listEl: HTMLElement, rule: FolderRule, index: number): void {
    const displayName = rule.pattern.trim().length > 0 ? rule.pattern : "(Empty pattern)";
    const setting = new Setting(listEl)
      .setName(displayName)
      .setDesc(formatRuleSummary(rule))
      .addExtraButton((button) =>
        button
          .setIcon("settings")
          .setTooltip("Edit rule")
          .onClick(() => {
            const modal = new FolderRuleModal(this.app, {
              mode: "edit",
              initialRule: rule,
              onSubmit: async (updated) => {
                this.plugin.settings.includeFolders[index] = updated;
                await this.plugin.saveSettings();
                this.display();
              },
            });
            modal.open();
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
      )
      .addToggle((toggle) =>
        toggle
          .setTooltip("Enable or disable this rule")
          .setValue(rule.enabled)
          .onChange(async (value) => {
            rule.enabled = value;
            setting.settingEl.classList.toggle("chrono-sort-rule-disabled", !value);
            await this.plugin.saveSettings();
          }),
      );

    setting.settingEl.classList.add("chrono-sort-rule-row");
    setting.settingEl.classList.toggle("chrono-sort-rule-disabled", !rule.enabled);
  }
}
