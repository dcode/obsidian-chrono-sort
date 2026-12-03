import { moment, Plugin, TFolder } from "obsidian";
import { buildCss } from "./css-builder";
import { DEFAULT_SETTINGS, sanitizeSettings } from "./defaults";
import { buildLocaleIndex } from "./locale";
import { ChronoSortSettingTab } from "./settings-tab";
import type { ChronoSortSettings, MomentLike, VaultItem } from "./types";

export const STYLE_ELEMENT_ID = "chrono-sort-styles";
export const REFRESH_DEBOUNCE_MS = 150;

export default class ChronoSortPlugin extends Plugin {
  override settings: ChronoSortSettings = { ...DEFAULT_SETTINGS, includeFolders: [] };
  private styleEl: HTMLStyleElement | null = null;
  private refreshTimer: ReturnType<typeof globalThis.setTimeout> | null = null;

  override async onload(): Promise<void> {
    await this.loadSettings();

    this.styleEl = document.createElement("style");
    this.styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(this.styleEl);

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
    if (this.refreshTimer !== null) {
      globalThis.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    if (this.styleEl !== null) {
      this.styleEl.remove();
      this.styleEl = null;
    }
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
    return moment as unknown as MomentLike | undefined;
  }

  scheduleRefresh(): void {
    if (this.refreshTimer !== null) {
      globalThis.clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = globalThis.setTimeout(() => {
      this.refreshTimer = null;
      this.refresh();
    }, REFRESH_DEBOUNCE_MS);
  }

  refresh(): void {
    if (this.styleEl === null) {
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
    this.styleEl.textContent = buildCss(items, this.settings, localeIndex);
  }
}
