# Supported Date Formats & Locales

Chrono Sort recognizes dates and time periods in both **folder names** and **file names** (file
extensions such as `.md`, `.canvas`, or `.pdf` are stripped automatically before parsing).

## Granularity Precedence

To prevent coarser patterns from shadowing finer dates (for example, matching `2026` inside
`2026-12-03`), names are parsed from most specific to least specific:

1. **Daily notes / full dates (`day`)**
2. **Weekly notes (`week`)**
3. **Quarterly notes (`quarter`)**
4. **Monthly notes & folders (`month`)**
5. **Yearly notes & folders (`year`)**

## Supported Patterns

### Daily Notes (`day`)

- **ISO & delimited**: `2026-12-03`, `2026.12.03`, `2026_12_03`, `2026-12-03 Daily Note`
- **Compact**: `20261203`, `20261203 Meeting`
- **CJK & Korean**: `2026年12月3日`, `2026년 12월 3일`, `12月3日`
- **Localized month names**:
    - `2026-Dec-03`
    - `December 3, 2026`, `Dec 3rd, 2026`
    - `3 December 2026`, `3. Dezember 2026`, `1er janvier 2026`
    - `3 de diciembre de 2026`, `3 декабря 2026`
    - Month + day without year (inherits ancestor folder year if present): `Dec 3`, `3 Dec`

Invalid calendar dates (such as `2026-02-30` or `2026-13-01`) are rejected.

### Weekly Notes (`week`)

- **ISO 8601 week with year**: `2026-W49`, `2026-w01`, `2026 W49`, `2026W49`, `2026 Week 49`,
    `W49 2026`, `Week 49, 2026`
- **Standalone week** (inherits ancestor year when available, e.g., inside `Journal/2026/Dec/`):
    `W49`, `Week 49`

Weeks are validated against the exact ISO 8601 week count for that year (52 or 53 weeks) and span
Monday `00:00:00.000` through Sunday `23:59:59.999` UTC.

### Quarterly Notes (`quarter`)

- **Year + quarter**: `2026-Q1`, `2026 Q4`, `2026Q2`, `Q3 2026`, `Quarter 4 2026`
- **Standalone quarter** (inherits ancestor year when available): `Q1`, `Q4 Review`, `Quarter 2`

### Monthly Notes & Folders (`month`)

- **Numeric**: `2026-12`, `2026_05`, `2026.01`, `2026年12月`, `2026년 12월`
- **Localized month name + year**: `2026-Dec`, `December 2026`, `Februar 2027`
- **Standalone localized month name**: `January`, `Dec`, `janvier`, `février`, `fevrier`
    (diacritic-folded), `März`, `январь`, `12月`, `一月`, `12월`, `01 - January`

Whole-token matching ensures ordinary words like `Marketing` (not March) and `Maybe` (not May) are
never misclassified.

### Yearly Notes & Folders (`year`)

- **Standalone 4-digit year** (`1000`–`2999`): `2024`, `2025`, `2026`, `2026年`, `2026년`
- **Embedded year** (`1900`–`2199`): `2026 Summary`, `Year 2025`

## Ancestor Year Context

When a folder path contains a year (such as `Journal/2026/Dec/`), child notes without an explicit
year (like `W49.md` or `Dec 3.md`) automatically inherit the closest ancestor year (`2026`) so they
sort accurately alongside dated notes like `2026-12-03.md`.

## Locale Support

Chrono Sort dynamically extracts full names, abbreviated names, contextual/genitive forms (e.g.,
Russian `января`, Polish `stycznia`, Czech `ledna`), dot-stripped forms (`janv.` → `janv`), and
diacritic-folded forms directly from Obsidian's bundled Moment.js—covering all 140+ supported
Moment.js locales.
