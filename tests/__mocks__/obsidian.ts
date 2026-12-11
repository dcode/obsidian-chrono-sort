import momentWithLocales from "moment/min/moment-with-locales.js";

// Augment HTMLElement with Obsidian's DOM helper methods used in settings UI.
declare global {
  interface HTMLElement {
    empty(): void;
    createEl<K extends keyof HTMLElementTagNameMap>(
      tag: K,
      options?: { cls?: string; text?: string },
    ): HTMLElementTagNameMap[K];
    createDiv(options?: { cls?: string; text?: string }): HTMLDivElement;
  }
}

if (typeof HTMLElement !== "undefined") {
  HTMLElement.prototype.empty = function empty(): void {
    this.innerHTML = "";
  };

  HTMLElement.prototype.createEl = function createEl<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    options?: { cls?: string; text?: string },
  ): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    if (options?.cls) {
      el.className = options.cls;
    }
    if (options?.text !== undefined) {
      el.textContent = options.text;
    }
    this.appendChild(el);
    return el;
  };

  HTMLElement.prototype.toggleClass = function toggleClass(
    classes: string | string[],
    value: boolean,
  ): void {
    for (const cls of Array.isArray(classes) ? classes : [classes]) {
      this.classList.toggle(cls, value);
    }
  };

  HTMLElement.prototype.setCssProps = function setCssProps(props: Record<string, string>): void {
    for (const [name, value] of Object.entries(props)) {
      this.style.setProperty(name, value);
    }
  };

  HTMLElement.prototype.createDiv = function createDiv(options?: {
    cls?: string;
    text?: string;
  }): HTMLDivElement {
    return this.createEl("div", options);
  };
}

export const moment = momentWithLocales;

export interface EventRef {
  name: string;
  callback: () => void;
}

export class TAbstractFile {
  path: string;
  name: string;
  parent: TFolder | null;

  constructor(path: string, name: string, parent: TFolder | null) {
    this.path = path;
    this.name = name;
    this.parent = parent;
  }
}

export class TFile extends TAbstractFile {}

export class TFolder extends TAbstractFile {
  children: TAbstractFile[] = [];
}

export interface Command {
  id: string;
  name: string;
  callback: () => void;
}

export interface MockVault {
  files: TAbstractFile[];
  listeners: Map<string, (() => void)[]>;
  getAllLoadedFiles(): TAbstractFile[];
  on(event: string, callback: () => void): EventRef;
  trigger(event: string): void;
}

export interface MockLeaf {
  view: { containerEl: HTMLElement };
}

export interface MockWorkspace {
  layoutReadyCallbacks: (() => void)[];
  leaves: Map<string, MockLeaf[]>;
  onLayoutReady(callback: () => void): void;
  triggerLayoutReady(): void;
  getLeavesOfType(viewType: string): MockLeaf[];
  on(event: string, callback: () => void): EventRef;
  trigger(event: string): void;
}

export interface App {
  vault: MockVault;
  workspace: MockWorkspace;
}

export function createMockApp(files: TAbstractFile[] = []): App {
  const listeners = new Map<string, (() => void)[]>();
  const layoutReadyCallbacks: (() => void)[] = [];
  const workspaceListeners = new Map<string, (() => void)[]>();
  const leaves = new Map<string, MockLeaf[]>();

  return {
    vault: {
      files,
      listeners,
      getAllLoadedFiles(): TAbstractFile[] {
        return this.files;
      },
      on(event: string, callback: () => void): EventRef {
        const list = listeners.get(event) ?? [];
        list.push(callback);
        listeners.set(event, list);
        return { name: event, callback };
      },
      trigger(event: string): void {
        const list = listeners.get(event) ?? [];
        for (const cb of list) {
          cb();
        }
      },
    },
    workspace: {
      layoutReadyCallbacks,
      leaves,
      onLayoutReady(callback: () => void): void {
        layoutReadyCallbacks.push(callback);
      },
      triggerLayoutReady(): void {
        for (const cb of layoutReadyCallbacks) {
          cb();
        }
      },
      getLeavesOfType(viewType: string): MockLeaf[] {
        return leaves.get(viewType) ?? [];
      },
      on(event: string, callback: () => void): EventRef {
        const list = workspaceListeners.get(event) ?? [];
        list.push(callback);
        workspaceListeners.set(event, list);
        return { name: event, callback };
      },
      trigger(event: string): void {
        for (const cb of workspaceListeners.get(event) ?? []) {
          cb();
        }
      },
    },
  };
}

export class Plugin {
  app: App;
  manifest: Record<string, unknown>;
  settings?: unknown;
  registeredEvents: EventRef[] = [];
  registeredCommands: Command[] = [];
  registeredSettingTabs: PluginSettingTab[] = [];
  storedData: unknown = null;

  constructor(app: App, manifest: Record<string, unknown> = {}) {
    this.app = app;
    this.manifest = manifest;
  }

  onload(): Promise<void> | void {
    // Subclasses override this method.
  }

  onunload(): void {
    // Subclasses override this method.
  }

  registerEvent(eventRef: EventRef): void {
    this.registeredEvents.push(eventRef);
  }

  addCommand(command: Command): Command {
    this.registeredCommands.push(command);
    return command;
  }

  addSettingTab(tab: PluginSettingTab): void {
    this.registeredSettingTabs.push(tab);
  }

  async loadData(): Promise<unknown> {
    return this.storedData;
  }

  async saveData(data: unknown): Promise<void> {
    this.storedData = structuredClone(data);
  }
}

export class PluginSettingTab {
  app: App;
  plugin: Plugin;
  containerEl: HTMLElement;

  constructor(app: App, plugin: Plugin) {
    this.app = app;
    this.plugin = plugin;
    this.containerEl = document.createElement("div");
  }

  display(): void {
    // Subclasses override this method.
  }
}

export class Modal {
  app: App;
  containerEl: HTMLElement;
  modalEl: HTMLElement;
  titleEl: HTMLElement;
  contentEl: HTMLElement;

  constructor(app: App) {
    this.app = app;
    this.containerEl = document.createElement("div");
    this.containerEl.className = "modal-container";
    this.modalEl = document.createElement("div");
    this.modalEl.className = "modal";
    this.titleEl = document.createElement("div");
    this.titleEl.className = "modal-title";
    this.contentEl = document.createElement("div");
    this.contentEl.className = "modal-content";
    this.modalEl.appendChild(this.titleEl);
    this.modalEl.appendChild(this.contentEl);
    this.containerEl.appendChild(this.modalEl);
  }

  setTitle(title: string): this {
    this.titleEl.textContent = title;
    return this;
  }

  open(): void {
    document.body.appendChild(this.containerEl);
    this.onOpen();
  }

  close(): void {
    this.onClose();
    this.containerEl.remove();
  }

  onOpen(): void {
    // Subclasses override this method.
  }

  onClose(): void {
    // Subclasses override this method.
  }
}

export class DropdownComponent {
  selectEl: HTMLSelectElement;
  private changeHandler: ((value: string) => void | Promise<void>) | null = null;

  constructor(containerEl: HTMLElement) {
    this.selectEl = document.createElement("select");
    containerEl.appendChild(this.selectEl);
    this.selectEl.addEventListener("change", () => {
      if (this.changeHandler !== null) {
        void this.changeHandler(this.selectEl.value);
      }
    });
  }

  addOption(value: string, display: string): this {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = display;
    this.selectEl.appendChild(opt);
    return this;
  }

  setValue(value: string): this {
    this.selectEl.value = value;
    return this;
  }

  onChange(cb: (value: string) => void | Promise<void>): this {
    this.changeHandler = cb;
    return this;
  }
}

export class TextComponent {
  inputEl: HTMLInputElement;
  private changeHandler: ((value: string) => void | Promise<void>) | null = null;

  constructor(containerEl: HTMLElement) {
    this.inputEl = document.createElement("input");
    this.inputEl.type = "text";
    containerEl.appendChild(this.inputEl);
    this.inputEl.addEventListener("input", () => {
      if (this.changeHandler !== null) {
        void this.changeHandler(this.inputEl.value);
      }
    });
  }

  setPlaceholder(placeholder: string): this {
    this.inputEl.placeholder = placeholder;
    return this;
  }

  setValue(value: string): this {
    this.inputEl.value = value;
    return this;
  }

  onChange(cb: (value: string) => void | Promise<void>): this {
    this.changeHandler = cb;
    return this;
  }
}

export class ToggleComponent {
  toggleEl: HTMLInputElement;
  private changeHandler: ((value: boolean) => void | Promise<void>) | null = null;

  constructor(containerEl: HTMLElement) {
    this.toggleEl = document.createElement("input");
    this.toggleEl.type = "checkbox";
    containerEl.appendChild(this.toggleEl);
    this.toggleEl.addEventListener("change", () => {
      if (this.changeHandler !== null) {
        void this.changeHandler(this.toggleEl.checked);
      }
    });
  }

  setTooltip(tooltip: string): this {
    this.toggleEl.title = tooltip;
    return this;
  }

  setValue(value: boolean): this {
    this.toggleEl.checked = value;
    return this;
  }

  onChange(cb: (value: boolean) => void | Promise<void>): this {
    this.changeHandler = cb;
    return this;
  }
}

export class ButtonComponent {
  buttonEl: HTMLButtonElement;
  private clickHandler: (() => void | Promise<void>) | null = null;

  constructor(containerEl: HTMLElement) {
    this.buttonEl = document.createElement("button");
    containerEl.appendChild(this.buttonEl);
    this.buttonEl.addEventListener("click", () => {
      if (this.clickHandler !== null) {
        void this.clickHandler();
      }
    });
  }

  setButtonText(text: string): this {
    this.buttonEl.textContent = text;
    return this;
  }

  setCta(): this {
    this.buttonEl.classList.add("mod-cta");
    return this;
  }

  onClick(cb: () => void | Promise<void>): this {
    this.clickHandler = cb;
    return this;
  }
}

export class ExtraButtonComponent {
  extraSettingsEl: HTMLButtonElement;
  private clickHandler: (() => void | Promise<void>) | null = null;

  constructor(containerEl: HTMLElement) {
    this.extraSettingsEl = document.createElement("button");
    this.extraSettingsEl.className = "clickable-icon extra-setting-button";
    containerEl.appendChild(this.extraSettingsEl);
    this.extraSettingsEl.addEventListener("click", () => {
      if (this.clickHandler !== null) {
        void this.clickHandler();
      }
    });
  }

  setIcon(icon: string): this {
    this.extraSettingsEl.dataset["icon"] = icon;
    return this;
  }

  setTooltip(tooltip: string): this {
    this.extraSettingsEl.title = tooltip;
    return this;
  }

  onClick(cb: () => void | Promise<void>): this {
    this.clickHandler = cb;
    return this;
  }
}

export class Setting {
  settingEl: HTMLElement;
  nameEl: HTMLElement;
  descEl: HTMLElement;
  controlEl: HTMLElement;

  constructor(containerEl: HTMLElement) {
    this.settingEl = document.createElement("div");
    this.settingEl.className = "setting-item";
    const infoEl = document.createElement("div");
    infoEl.className = "setting-item-info";
    this.nameEl = document.createElement("div");
    this.nameEl.className = "setting-item-name";
    this.descEl = document.createElement("div");
    this.descEl.className = "setting-item-description";
    infoEl.appendChild(this.nameEl);
    infoEl.appendChild(this.descEl);
    this.controlEl = document.createElement("div");
    this.controlEl.className = "setting-item-control";
    this.settingEl.appendChild(infoEl);
    this.settingEl.appendChild(this.controlEl);
    containerEl.appendChild(this.settingEl);
  }

  setName(name: string): this {
    this.nameEl.textContent = name;
    return this;
  }

  setDesc(desc: string): this {
    this.descEl.textContent = desc;
    return this;
  }

  setHeading(): this {
    this.settingEl.classList.add("setting-item-heading");
    return this;
  }

  addDropdown(cb: (dropdown: DropdownComponent) => void): this {
    cb(new DropdownComponent(this.controlEl));
    return this;
  }

  addText(cb: (text: TextComponent) => void): this {
    cb(new TextComponent(this.controlEl));
    return this;
  }

  addToggle(cb: (toggle: ToggleComponent) => void): this {
    cb(new ToggleComponent(this.controlEl));
    return this;
  }

  addButton(cb: (button: ButtonComponent) => void): this {
    cb(new ButtonComponent(this.controlEl));
    return this;
  }

  addExtraButton(cb: (button: ExtraButtonComponent) => void): this {
    cb(new ExtraButtonComponent(this.controlEl));
    return this;
  }
}
