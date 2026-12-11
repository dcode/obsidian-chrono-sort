# How It Works

## Display-Only CSS Ordering

Chrono Sort never reads note contents, renames files, or modifies anything on disk. All of its
styling ships in the plugin's `styles.css`; at runtime it only adds one class and a few CSS custom
properties to the File Explorer's own elements.

For each eligible folder, Chrono Sort adds `chrono-sort-sorted` to that folder's
`.nav-folder-children` container, which `styles.css` turns into a vertical Flexbox column. Each
row's CSS `order` comes from custom properties:

```css
.nav-folder-children.chrono-sort-sorted {
  --chrono-sort-order: initial;
  display: flex;
  flex-direction: column;
}

.nav-folder-children.chrono-sort-sorted > .nav-folder {
  order: var(--chrono-sort-order, var(--chrono-sort-folder-order));
}

.nav-folder-children.chrono-sort-sorted > .nav-file {
  order: var(--chrono-sort-order, var(--chrono-sort-file-order));
}
```

- `--chrono-sort-folder-order` and `--chrono-sort-file-order` are set on the sorted container and
    place undated folders (for example `10000`) and undated files (for example `30000`).
- `--chrono-sort-order` is set on each dated folder or file row (for example `20001` for the first
    dated note) and takes precedence over the container defaults.

The vault root is handled the same way through `.nav-folder.mod-root > .nav-folder-children`.
Unloading the plugin removes the class and properties, returning the File Explorer to its native
order.

## Grouping & Threshold Safeguards

- **Folders stay above files**: Matching Obsidian's File Explorer layout, subfolders always appear
    above files.
- **Non-date items stay below chronological items**: Within each group (folders and files
    independently), non-date items keep Obsidian's native sort order beneath the chronologically
    sorted items.
- **Two-item minimum**: A subfolder group or file group is only reordered if it contains at least
    **two** recognized date/period items. This prevents stray names containing a year or month from
    unintentionally reordering unrelated folders.

## Live Updates

Chrono Sort listens to Obsidian's `create`, `delete`, and `rename` vault events and coalesces bursts
(such as syncs or folder moves) with a 150 ms debounce. You can also trigger an immediate refresh at
any time via the **Refresh chronological sort** command in the Command Palette.

The File Explorer creates rows lazily, for example when you expand a folder. Chrono Sort watches
each open File Explorer for new rows and applies the current order to them as they appear.
