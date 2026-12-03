# Installation

Every tagged release (`X.Y.Z`, or `X.Y.Z-beta.N` for pre-releases) publishes ready-to-install assets
on GitHub Releases:

- `chrono-sort-<version>.zip` — complete plugin folder ready to extract
- `main.js`, `manifest.json`, and `styles.css` — individual files compatible with Obsidian
    Community Plugins and BRAT

## Option 1: Install from a Release Zip Bundle

1. Download `chrono-sort-<version>.zip` from the latest GitHub Release.

2. Extract the archive into your vault's `.obsidian/plugins/` directory so you have:

    ```text
    <your-vault>/.obsidian/plugins/chrono-sort/
    ├── main.js
    ├── manifest.json
    └── styles.css
    ```

3. Open **Settings → Community plugins** in Obsidian, reload installed plugins (or restart
    Obsidian), and enable **Chrono Sort**.

## Option 2: Install via BRAT

1. Install and enable the **BRAT** community plugin in Obsidian.
2. Open the Command Palette and run **BRAT: Add a beta plugin for testing**.
3. Paste this repository's GitHub URL and confirm.
4. Enable **Chrono Sort** in **Settings → Community plugins**.

## Option 3: Build from Source

```bash
git clone https://github.com/dcode/obsidian-chrono-sort.git
cd obsidian-chrono-sort
npm install
npm run build
```

Copy `main.js`, `manifest.json`, and `styles.css` into
`<your-vault>/.obsidian/plugins/chrono-sort/`.
