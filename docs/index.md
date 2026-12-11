# Chrono Sort

**Chrono Sort** is an Obsidian plugin that displays date-based folders and files in natural
chronological order inside Obsidian's built-in File Explorer—without renaming, moving, or touching
any files on disk.

Inspired by [Month Folder Order](https://github.com/ellimist-afk/month-folder-order), Chrono Sort
expands chronological sorting far beyond English month folders.

## Key Features

- **Folders and files**: Sorts year folders (`2024`, `2025`, `2026`), quarter folders/notes
    (`2026-Q1`–`2026-Q4`), month folders/notes (`Jan`–`Dec`, `janvier`, `12月`), weekly notes
    (`2026-W49`), and daily notes (`2026-12-03`).
- **Ascending or descending order**: Choose a global default sort direction and override it per
    folder or pattern.
- **Period note placement**: Place week, month, and quarter notes at either the **beginning**
    (default) or the **end** of their time period.
- **Per-folder include rules**: Leave the include list empty to sort your entire vault, or target
    specific paths, wildcards, and date-token patterns such as `Meetings/[MMM]/...` (ascending) and
    `Journal/[MMM]/[YYYY-MM-DD]` (descending).
- **Full Moment.js locale support**: Automatically uses Obsidian's bundled `moment.js` (supporting
    140+ locales) without bundling Moment into the plugin.
- **Non-destructive display-only sorting**: Uses Flexbox `order` from the plugin's `styles.css`,
    driven by CSS custom properties on File Explorer rows. Disable the plugin at any time and your
    vault returns immediately to Obsidian's native order.

## Quick Example

![Comparison of Obsidian File Explorer before and after Chrono Sort](assets/images/file-explorer-comparison.png)

Suppose your `Journal/2026/Dec/` folder contains:

- `2026-12-01.md`
- `2026-12-02.md`
- `2026-12-03.md`
- `2026-W49.md`

With **Descending** sort order and **End of period** placement, Chrono Sort displays them as:

1. `2026-W49.md`
2. `2026-12-03.md`
3. `2026-12-02.md`
4. `2026-12-01.md`

## Next Steps

- [Install Chrono Sort](installation.md)
- [Configure sort order, period placement, and folder rules](configuration.md)
- [Browse supported date formats and locales](date-formats.md)
