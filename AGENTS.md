# Project guidance

## Purpose and use cases

- Travel Lister makes packing lists by combining reusable templates, such as "Week away" or "Ski holiday", rather than starting from a blank list.
- Templates are long-lived and reused. Lists are short-lived, made for one trip, and then printed or ticked off.
- Main use: on a laptop, manage templates and create a list, then print it. On a phone or tablet, mostly tick items off a list.
- Typical flow: pick one or more templates (with a season if they have seasonal items), generate a list, adjust it, print it or
  use the checklist, and reuse the template selection for a later trip.
- The user's own templates are kept apart from the shipped defaults, can be hidden or favourited, and can be exported and
  imported as YAML to move between devices.
- The app is personal and single-user: no accounts, no server, no sync. Everything runs in the browser and works offline once loaded.

Rules to apply when analysing or planning a feature:

- A list is a snapshot. Changing a template or category must never change an existing list, and changing a list must never change its templates.
- Combining templates removes duplicate item names (ignoring case and surrounding spaces); the first occurrence wins and keeps its category, section and notes.
- Every item must appear on the printout, which must read well in black and white.
- The core is travel packing. Support for other kinds of list is a future possibility (spec section 11), so do not add generic list features on speculation.
- Shopping categories are a side use. Keep them out of travel pickers, using groups and "only when used" rather than adding more global categories.
- Prefer the smallest change that serves these uses. If a feature would change one of these rules, ask the user first.
- The product specification in `docs/travel-lister.md` holds the full detail.

## Project shape

- This is a Svelte 5 + TypeScript + Vite progressive web app.
- App screens are in `src/routes`, reusable UI is in `src/components`, domain and persistence logic is in `src/lib`.
- Shipped templates and categories are defined in `src/lib/defaults.yaml` and parsed by `src/lib/defaults.ts` / `src/lib/yaml.ts`.
- Unit tests are `src/lib/*.test.ts`, component tests are `src/components.test.ts`, and browser tests are in `tests/e2e`.
- `docs/travel-lister.md` is the product specification. If implementation plans or existing behavior conflict with it, follow the spec
  unless the user has since chosen a different behavior.
- `docs/implementation-plan.md` records design decisions.
- Pushing to `main` runs all checks and, if they pass, deploys to GitHub Pages (`.github/workflows/deploy.yml`).

## Data rules

- IDs in `src/lib/defaults.yaml` are persisted in user data. Never change or reuse shipped template or category IDs.
- Item IDs in the defaults derive from the item name, so renaming a shipped item changes its ID.
- In `defaults.yaml`, list each category only once per section of a template; a repeated key stops the whole file from loading.
- User data is in two `localStorage` keys: `travel-lister.library` and `travel-lister.lists`. Never overwrite data that cannot be read.
- The user's templates and changes to defaults are stored separately from the shipped defaults (`resolveLibrary` merges them).
- `resolveLibrary` omits hidden defaults. Use `resolveAll` when they must count, such as category use, export and import.
- A list cannot include the same template twice.
- New fields in stored data must be optional when reading, so older data and backups still load (see `favoriteTemplates` in `transfer.ts`).
- The full backup is JSON (`src/lib/transfer.ts`). Template and single-list files are YAML (`src/lib/yaml.ts`) that refer to things by name, not ID.
- Existing generated lists are snapshots. Changes to templates or categories must not silently alter lists already created.
- Keep imports backward compatible where possible. Validate malformed or unknown data rather than silently dropping it.
- Keep YAML import/export round trips covered by tests when changing its format.
- Category groups (an optional `group` on a category) organise pickers. Template category scoping is still a requested product direction, not yet implemented;
  preserve existing saved data and list snapshot behavior when implementing it.

## UI and printing

- Screen-only styles go inside the `@media screen` blocks in `src/app.css`, so they do not leak into print.
- The printout must read well in colour and in black and white: text and thin lines, no filled areas. It always includes every item.
- Laptops are the main device for managing templates and lists; phones are mainly for ticking off a list. Check both widths.

## Versioning

- After a push, increment the patch version once in `package.json` and `package-lock.json` before the next push.
- Do not increment the patch version repeatedly for several local changes between pushes.

## Verification

- Run `npm run check` for Svelte and TypeScript diagnostics.
- Run `npm test` for the Vitest suite, which enforces 90% coverage of `src/lib`.
- Aim for 100% of lines and branches in `src/lib`, as the coverage report shows. Every new branch, including missing, empty, invalid and older-data cases, gets a test in the same change. If a branch cannot be reached, say why rather than leaving it silently uncovered.
- Run `npm run test:e2e` for Playwright browser tests; the suite builds and starts a local preview server. Run `npx playwright install chromium` once first.
- Run `npm run build` to verify the production/PWA build when changing app behavior or build configuration.
- If a command cannot run because of the environment, report that clearly instead of treating it as a pass.
