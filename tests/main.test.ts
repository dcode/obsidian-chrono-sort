import type { App, PluginManifest } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SORTED_CLASS } from "../src/explorer-dom";
import ChronoSortPlugin, { FILE_EXPLORER_VIEW_TYPE, REFRESH_DEBOUNCE_MS } from "../src/main";
import { createMockApp, type MockLeaf, TFile, TFolder } from "./__mocks__/obsidian";
import { childrenFor, orderOf, renderExplorer, rowFor } from "./explorer-fixture";

function createSampleVault() {
  const root = new TFolder("/", "/", null);
  const journal = new TFolder("Journal", "Journal", root);
  const year2026 = new TFolder("Journal/2026", "2026", journal);
  const dec = new TFolder("Journal/2026/Dec", "Dec", year2026);
  const jan = new TFolder("Journal/2026/Jan", "Jan", year2026);
  const d1 = new TFile("Journal/2026/Dec/2026-12-01.md", "2026-12-01.md", dec);
  const d3 = new TFile("Journal/2026/Dec/2026-12-03.md", "2026-12-03.md", dec);
  const w49 = new TFile("Journal/2026/Dec/2026-W49.md", "2026-W49.md", dec);

  return [root, journal, year2026, dec, jan, d1, d3, w49];
}

function createSampleExplorer(): HTMLDivElement {
  return renderExplorer([
    {
      path: "Journal",
      children: [
        {
          path: "Journal/2026",
          children: [
            {
              path: "Journal/2026/Dec",
              children: [
                { path: "Journal/2026/Dec/2026-12-01.md" },
                { path: "Journal/2026/Dec/2026-12-03.md" },
                { path: "Journal/2026/Dec/2026-W49.md" },
              ],
            },
            { path: "Journal/2026/Jan", children: [] },
          ],
        },
      ],
    },
  ]);
}

function setExplorers(app: ReturnType<typeof createMockApp>, ...els: HTMLElement[]): void {
  const leaves: MockLeaf[] = els.map((containerEl) => ({ view: { containerEl } }));
  app.workspace.leaves.set(FILE_EXPLORER_VIEW_TYPE, leaves);
}

function createPlugin(app: ReturnType<typeof createMockApp>): ChronoSortPlugin {
  return new ChronoSortPlugin(app as unknown as App, {} as PluginManifest);
}

describe("ChronoSortPlugin", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads settings, registers command/events/tab, and orders the File Explorer on layout ready", async () => {
    const mockApp = createMockApp(createSampleVault());
    const explorerEl = createSampleExplorer();
    setExplorers(mockApp, explorerEl);
    const plugin = createPlugin(mockApp);
    (plugin as unknown as { storedData: unknown }).storedData = {
      defaultOrder: "desc",
      periodNotePlacement: "end",
      locale: "en",
      includeFolders: [],
    };

    await plugin.onload();

    expect(plugin.settings.defaultOrder).toBe("desc");
    expect(plugin.settings.periodNotePlacement).toBe("end");
    // Nothing is applied before the layout is ready.
    expect(explorerEl.querySelectorAll(`.${SORTED_CLASS}`)).toHaveLength(0);

    mockApp.workspace.triggerLayoutReady();
    expect(childrenFor(explorerEl, "Journal/2026/Dec").classList.contains(SORTED_CLASS)).toBe(true);
    expect(orderOf(rowFor(explorerEl, "Journal/2026/Dec/2026-W49.md"))).toBe("20001");
    expect(orderOf(rowFor(explorerEl, "Journal/2026/Dec/2026-12-03.md"))).toBe("20002");
    expect(orderOf(rowFor(explorerEl, "Journal/2026/Dec/2026-12-01.md"))).toBe("20003");

    // Command callback refreshes the order
    const commands = (plugin as unknown as { registeredCommands: { callback: () => void }[] })
      .registeredCommands;
    expect(commands).toHaveLength(1);
    plugin.settings.defaultOrder = "asc";
    commands[0]?.callback();
    expect(orderOf(rowFor(explorerEl, "Journal/2026/Jan"))).toBe("1");
    expect(orderOf(rowFor(explorerEl, "Journal/2026/Dec"))).toBe("2");

    plugin.onunload();
    expect(explorerEl.querySelectorAll(`.${SORTED_CLASS}`)).toHaveLength(0);
    expect(orderOf(rowFor(explorerEl, "Journal/2026/Jan"))).toBe("");
    expect(plugin.getSortPlan().rows.size).toBe(0);
  });

  it("debounces vault create, delete, and rename events and cleans up pending timer on unload", async () => {
    const mockApp = createMockApp(createSampleVault());
    const plugin = createPlugin(mockApp);
    await plugin.onload();

    const refreshSpy = vi.spyOn(plugin, "refresh");

    // Burst of events coalesces into a single debounced refresh
    mockApp.vault.trigger("create");
    mockApp.vault.trigger("rename");
    mockApp.vault.trigger("delete");

    expect(refreshSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(plugin.getSortPlan().rows.size).toBeGreaterThan(0);

    // Trigger another event and unload before debounce fires
    mockApp.vault.trigger("create");
    plugin.onunload();
    vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    // Calling onunload, refresh, or a layout change when already unloaded is a safe no-op
    plugin.onunload();
    plugin.refresh();
    mockApp.workspace.trigger("layout-change");
    expect(plugin.getSortPlan().rows.size).toBe(0);
  });

  it("persists settings and immediately refreshes on saveSettings", async () => {
    const mockApp = createMockApp(createSampleVault());
    const explorerEl = createSampleExplorer();
    setExplorers(mockApp, explorerEl);
    const plugin = createPlugin(mockApp);
    await plugin.onload();

    plugin.settings.defaultOrder = "desc";
    await plugin.saveSettings();

    expect(orderOf(rowFor(explorerEl, "Journal/2026/Dec"))).toBe("1");
    expect((plugin as unknown as { storedData: unknown }).storedData).toEqual(plugin.settings);

    plugin.onunload();
  });

  it("follows File Explorers opened and closed on layout change", async () => {
    const mockApp = createMockApp(createSampleVault());
    const firstEl = createSampleExplorer();
    const secondEl = createSampleExplorer();
    setExplorers(mockApp, firstEl);
    const plugin = createPlugin(mockApp);
    await plugin.onload();
    mockApp.workspace.triggerLayoutReady();
    expect(orderOf(rowFor(firstEl, "Journal/2026/Dec"))).toBe("2");

    setExplorers(mockApp, secondEl);
    mockApp.workspace.trigger("layout-change");
    expect(orderOf(rowFor(secondEl, "Journal/2026/Dec"))).toBe("2");

    plugin.onunload();
    expect(orderOf(rowFor(secondEl, "Journal/2026/Dec"))).toBe("");
    // The closed explorer was released, so unloading leaves it untouched.
    expect(orderOf(rowFor(firstEl, "Journal/2026/Dec"))).toBe("2");
  });

  it("orders rows that the File Explorer renders after the last refresh", async () => {
    vi.useRealTimers();
    const mockApp = createMockApp(createSampleVault());
    const explorerEl = createSampleExplorer();
    setExplorers(mockApp, explorerEl);
    const plugin = createPlugin(mockApp);
    await plugin.onload();
    mockApp.workspace.triggerLayoutReady();

    // Obsidian re-renders a folder's rows, for example when it is collapsed and expanded.
    const decChildrenEl = childrenFor(explorerEl, "Journal/2026/Dec");
    const fresh = createSampleExplorer();
    const freshRowEl = rowFor(fresh, "Journal/2026/Dec/2026-12-01.md");
    decChildrenEl.replaceChildren(freshRowEl);
    expect(orderOf(freshRowEl)).toBe("");

    await vi.waitFor(() => {
      expect(orderOf(freshRowEl)).toBe("20002");
    });

    plugin.onunload();
  });
});
