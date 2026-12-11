import { moment, Plugin, TFolder } from "obsidian";
import { DEFAULT_SETTINGS, sanitizeSettings } from "./defaults";
import { applySortPlan } from "./explorer-dom";
import { buildLocaleIndex } from "./locale";
import { ChronoSortSettingTab } from "./settings-tab";
import { buildSortPlan, emptySortPlan, type SortPlan } from "./sort-plan";
import type { ChronoSortSettings, MomentLike, VaultItem } from "./types";

export const FILE_EXPLORER_VIEW_TYPE = "file-explorer";
export const REFRESH_DEBOUNCE_MS = 150;

export default class ChronoSortPlugin extends Plugin {
  override settings: ChronoSortSettings = { ...DEFAULT_SETTINGS, includeFolders: [] };
  private plan: SortPlan = emptySortPlan();
  private readonly explorerObservers = new Map<HTMLElement, MutationObserver>();
  private refreshTimer: number | null = null;
  private loaded = false;

  override async onload(): Promise<void> {
    await this.loadSettings();
    this.loaded = true;

    this.addSettingTab(new ChronoSortSettingTab(this.app, this));

    this.addCommand({
      id: "refresh-chrono-sort",
      name: "Refresh chronological sort",
      callback: () => {
        this.refresh();
      },
    });

    this.app.workspace.onLayoutReady(() => {
      this.refresh();
    });

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.applyToExplorers();
      }),
    );
    this.registerEvent(
      this.app.vault.on("create", () => {
        this.scheduleRefresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", () => {
        this.scheduleRefresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", () => {
        this.scheduleRefresh();
      }),
    );
  }

  override onunload(): void {
    this.loaded = false;
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.plan = emptySortPlan();
    for (const [rootEl, observer] of this.explorerObservers) {
      observer.disconnect();
      applySortPlan(rootEl, this.plan);
    }
    this.explorerObservers.clear();
  }

  async loadSettings(): Promise<void> {
    const stored: unknown = await this.loadData();
    this.settings = sanitizeSettings(stored);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.refresh();
  }

  getMoment(): MomentLike | undefined {
    return moment;
  }

  getSortPlan(): SortPlan {
    return this.plan;
  }

  scheduleRefresh(): void {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      this.refresh();
    }, REFRESH_DEBOUNCE_MS);
  }

  refresh(): void {
    if (!this.loaded) {
      return;
    }

    const items: VaultItem[] = [];
    for (const file of this.app.vault.getAllLoadedFiles()) {
      if (file.parent === null) {
        continue;
      }
      items.push({
        path: file.path,
        name: file.name,
        parentPath: file.parent.path,
        isFolder: file instanceof TFolder,
      });
    }

    const localeIndex = buildLocaleIndex(this.getMoment(), this.settings.locale);
    this.plan = buildSortPlan(items, this.settings, localeIndex);
    this.applyToExplorers();
  }

  /**
   * Applies the current plan to every open File Explorer, and watches each one so rows that
   * Obsidian renders later (an expanded folder, a new note) get their order too.
   */
  applyToExplorers(): void {
    if (!this.loaded) {
      return;
    }

    const current = new Set<HTMLElement>();
    for (const leaf of this.app.workspace.getLeavesOfType(FILE_EXPLORER_VIEW_TYPE)) {
      const rootEl = leaf.view.containerEl;
      current.add(rootEl);
      if (!this.explorerObservers.has(rootEl)) {
        const observer = new MutationObserver(() => {
          applySortPlan(rootEl, this.plan);
        });
        observer.observe(rootEl, { childList: true, subtree: true });
        this.explorerObservers.set(rootEl, observer);
      }
      applySortPlan(rootEl, this.plan);
    }

    for (const [rootEl, observer] of this.explorerObservers) {
      if (!current.has(rootEl)) {
        observer.disconnect();
        this.explorerObservers.delete(rootEl);
      }
    }
  }
}
