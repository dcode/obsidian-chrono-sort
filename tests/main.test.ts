import type { App, PluginManifest } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ChronoSortPlugin, { REFRESH_DEBOUNCE_MS, STYLE_ELEMENT_ID } from "../src/main";
import { createMockApp, TFile, TFolder } from "./__mocks__/obsidian";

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

describe("ChronoSortPlugin", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.head.innerHTML = "";
  });

  afterEach(() => {
    vi.useRealTimers();
    document.head.innerHTML = "";
  });

  it("loads settings, registers command/events/tab, injects stylesheet, and refreshes on layout ready", async () => {
    const mockApp = createMockApp(createSampleVault());
    const plugin = new ChronoSortPlugin(mockApp as unknown as App, {} as PluginManifest);
    (plugin as unknown as { storedData: unknown }).storedData = {
      defaultOrder: "desc",
      periodNotePlacement: "end",
      locale: "en",
      includeFolders: [],
    };

    await plugin.onload();

    const styleEl = document.getElementById(STYLE_ELEMENT_ID);
    expect(styleEl).not.toBeNull();
    expect(plugin.settings.defaultOrder).toBe("desc");
    expect(plugin.settings.periodNotePlacement).toBe("end");

    // Layout ready triggers initial refresh
    mockApp.workspace.triggerLayoutReady();
    expect(styleEl?.textContent).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-W49.md"]) {\n  order: 20001;\n}',
    );
    expect(styleEl?.textContent).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-12-03.md"]) {\n  order: 20002;\n}',
    );
    expect(styleEl?.textContent).toContain(
      '.nav-file:has(> .nav-file-title[data-path="Journal/2026/Dec/2026-12-01.md"]) {\n  order: 20003;\n}',
    );

    // Command callback refreshes stylesheet
    const commands = (plugin as unknown as { registeredCommands: { callback: () => void }[] })
      .registeredCommands;
    expect(commands).toHaveLength(1);
    plugin.settings.defaultOrder = "asc";
    commands[0]?.callback();
    expect(styleEl?.textContent).toContain(
      '.nav-folder:has(> .nav-folder-title[data-path="Journal/2026/Jan"]) {\n  order: 1;\n}',
    );

    plugin.onunload();
    expect(document.getElementById(STYLE_ELEMENT_ID)).toBeNull();
  });

  it("debounces vault create, delete, and rename events and cleans up pending timer on unload", async () => {
    const mockApp = createMockApp(createSampleVault());
    const plugin = new ChronoSortPlugin(mockApp as unknown as App, {} as PluginManifest);
    await plugin.onload();

    const refreshSpy = vi.spyOn(plugin, "refresh");

    // Burst of events coalesces into a single debounced refresh
    mockApp.vault.trigger("create");
    mockApp.vault.trigger("rename");
    mockApp.vault.trigger("delete");

    expect(refreshSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    // Trigger another event and unload before debounce fires
    mockApp.vault.trigger("create");
    plugin.onunload();
    vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    // Calling onunload and refresh when already unloaded is a safe no-op
    plugin.onunload();
    plugin.refresh();
    expect(document.getElementById(STYLE_ELEMENT_ID)).toBeNull();
  });

  it("persists settings and immediately refreshes on saveSettings", async () => {
    const mockApp = createMockApp(createSampleVault());
    const plugin = new ChronoSortPlugin(mockApp as unknown as App, {} as PluginManifest);
    await plugin.onload();

    plugin.settings.defaultOrder = "desc";
    await plugin.saveSettings();

    const styleEl = document.getElementById(STYLE_ELEMENT_ID);
    expect(styleEl?.textContent).toContain(
      '.nav-folder:has(> .nav-folder-title[data-path="Journal/2026/Dec"]) {\n  order: 1;\n}',
    );
    expect((plugin as unknown as { storedData: unknown }).storedData).toEqual(plugin.settings);

    plugin.onunload();
  });
});
