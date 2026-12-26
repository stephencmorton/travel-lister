# Travel packing list app - implementation plan

## Context
Build the app described in `travel-lister.md` (v0.2). Its purpose is reusable templates that produce mostly short-lived lists. The repo holds only the spec, `README.md` and an AGPL-3.0 `LICENSE`.

Your decisions:
- TypeScript PWA with Svelte, hosted on GitHub Pages.
- **Laptop first**: manage templates and create lists there, then usually print and fill in on paper. Phone and tablet are mainly for filling in a list already created.
- **Default templates ship with the app.** Your customizations are stored separately from lists.
- **Robust unit tests.**
- In-app checklist (spec section 5) is in scope; the contrary line in section 10 is stale.
- Printing always includes all items.
- A single list can be exported and imported, to get it onto a phone (addition to the spec).

## Stack
- Svelte 5 + TypeScript + Vite (not SvelteKit). Node 26 and npm 11 are installed.
- `vite-plugin-pwa` for offline use and install.
- `svelte-dnd-action` for reordering (confirm Svelte 5 support before use).
- Vitest, `@testing-library/svelte`, Playwright, `svelte-check`.
- Hash routing written in the app (GitHub Pages has no SPA fallback), relative `base`.

## Layout
```
src/lib/model.ts          types, name normalization
src/lib/defaults.ts       shipped categories and templates, with fixed ids
src/lib/library.ts        defaults + your changes, template and category operations
src/lib/generate.ts       merge, dedupe, ordering, add-template, exclusions
src/lib/transfer.ts       backup and single-list export/import, validation
src/lib/store.svelte.ts   app state and persistence
src/routes/               Lists, NewList, ListEdit, Checklist, Templates, TemplateEdit, Categories, Data
src/components/           TemplateEditor, SortableList, ConfirmDialog
src/App.svelte, app.css, print.css
tests/e2e/                Playwright
.github/workflows/deploy.yml
```
Logic lives in `src/lib` as pure functions so it can be tested without a browser. `TemplateEditor` is shared by template management, new-list and add-template.

## Data and storage
Two `localStorage` keys, each with a schema version:
- **Library** (long-lived): your new templates and categories, changes to default ones, category order, settings.
- **Lists** (short-lived): each list is a self-contained snapshot with sources, categories, items, checks and exclusions.

Defaults are read from the app and are not copied into storage until you change one:
- Editing a default directly saves your version under its id; deleting it records the id as removed.
- App updates improve the defaults you have not touched and never overwrite your changes.
- If an update adds a default that uses a category you deleted, that category comes back.

Also: request `navigator.storage.persist()`, show an error if a save fails, and reload on the `storage` event so two tabs do not overwrite each other.

A template is one ordered array of items (name, category, section, notes, season: none/summer/winter).

## Transfer
- **Full backup**: library and lists. Restore replaces everything after confirmation.
- **Single list**: export one list; import adds it. If that list already exists, ask whether to replace it (checks included) or keep both.

## Screens
- Template, category and list editing are designed for a laptop: mouse and keyboard, dense layout, quick repeated item entry. They remain usable on small screens.
- The checklist is designed for touch as well: large targets, one column on phones.
- Print is a main output: compact CSS columns, section and category headings, empty checkboxes, notes, `break-inside: avoid` on categories.
- The Lists page makes deleting old lists easy (with confirmation).

## Behaviour choices where the spec is silent
Please check these.
1. Adding a template matches categories by source id, then by name. A category renamed since the list was made keeps its old name there, without a duplicate heading.
2. A list has one category order, used by both sections.
3. New items from an added template go at the end of their category; new categories go last.
4. Renaming a list item does not exclude its old name, so a later added template can bring it back.
5. Manually adding or renaming to an excluded name clears the exclusion.
6. Category names are unique, ignoring case.
7. "Completed items to bottom" is an app-wide display setting; saved order and printout are unaffected.
8. Reusing a list's selection opens the new-list flow prefilled. Deleted templates are named, and you can continue without them.
9. There is no "reset to default" button for a changed or deleted default template in this version.
10. A list cannot include a template twice, even with a different season. Templates already in a list cannot be added again.

## Testing
- Write the tests for each `src/lib` module from the spec rules, alongside or before the code. Name them after the rule they check.
- **Unit**: dedupe (case, whitespace, first wins), ordering, seasons, no repeated templates, add-template preserving edits and checks, exclusions, independence of lists from templates, category delete guard.
- **Storage**: defaults merged with changes, app update with new defaults, save failure, corrupt or unknown-version data (report it, never silently overwrite).
- **Transfer**: round trips, rejected files leave data untouched, list id clash.
- **Component**: TemplateEditor, checklist, new-list flow.
- **End to end** (Playwright, built app): create from two templates, check, reload; template edit does not change an existing list; export and import; print layout under print media; offline reload.
- Coverage threshold of 90% on `src/lib`. CI runs type check and all tests, and deploys only if they pass.

## Milestones
Each ends with tests and type check passing.
1. **Scaffold**: Vite project (generated in a temp directory and copied in, as the repo is not empty), `.gitignore`, test tooling, CI checks.
2. **Core logic**: model, defaults, library, generate, with unit tests.
3. **Templates**: store, category management, template create/edit/duplicate/delete, edit-original-or-copy prompt.
4. **Lists and print**: new-list flow (with optional template editing), list editing, add template, reuse selection, print stylesheet. This completes the main laptop workflow.
5. **Checklist and transfer**: check/uncheck, clear all, display preference, backup and single-list export/import.
6. **Release**: PWA manifest and icons, deploy workflow, README.

Code follows your global standards: ASCII only, 4-space indent, aligned assignments, lines up to 180 characters. No commits unless you ask, and no pushes.

## Verification
- `npm run check`, `npm test`, `npm run test:e2e`, `npm run build`.
- In a browser: drag reorder, print preview, phone-width checklist.
- For you to do: push, set GitHub Pages source to "GitHub Actions", print a real list, and try a list on your phone. On iPhone, install to the home screen before importing, as it is stored separately from Safari.

## Second round of changes
Where this differs from the sections above, this applies.

- **Modes**: a coloured bar (`ModeBar.svelte`) names the current activity and what a change affects.
- **Click-to-edit**: `ItemBoard.svelte` shows list and template items as text by section and category, and edits one in place.
  Items are dragged within a category; template categories can be reordered too.
- **YAML** (`src/lib/yaml.ts`): templates files and single-list files refer to things by name. The full backup remains JSON (`transfer.ts`).
  The YAML list file replaces the JSON one, and list import clashes are detected by name.
- **Defaults** are written in `src/lib/defaults.yaml` with fixed ids.
- **Own templates**: export and import from the Templates page, and a setting that hides unchanged defaults.
