# travel-lister
A template-based travel packing list generation tool.

Pick one or more templates, generate a combined list, then print it or check items off on a phone. See the [specification](docs/travel-lister.md) and the [implementation plan](docs/implementation-plan.md).

## User guide

**Making a list**

1. Choose **New list**, give the list a name, and optionally add departure and return dates.
2. Tick the templates you want. Their items are combined into one list. If two templates share an item, the first one ticked wins.
3. For templates with seasonal items, choose Summer or Winter. Items for the other season are left out.
4. Choose **Generate list**. To change the templates first, use **Edit selected templates**.

**Working with a list**

- **Edit** is for changing the list. Click an item to change its name, notes, category or section, then **Done**. Drag the handle to reorder.
- **Add a template to this list** adds another template's items. Items already on the list are kept.
- **Checklist** is for ticking things off while packing. Ticks are saved. **Clear all checks** unticks everything, after confirmation.
- **Print** prints the whole list, in colour or black and white.
- **Reuse templates** starts a new list with the same templates. **Export** saves this list as a YAML file, and **Import list** on the Lists page loads one.

Changing a list never changes its templates, and changing a template never changes lists already made.

**Templates**

- Click a template to see and edit its items. A default template asks whether you want to edit the original or make your own copy.
- The star marks a favourite. The **Favourites** view shows only those.
- **Hide unchanged default templates** hides the defaults you have not changed. Templates you have edited stay visible.
- **Duplicate** copies a template. **Delete** removes it, after confirmation.

**Including other templates**

- A template can include other templates, so you do not repeat their items. Use **Included templates** at the top of the editor to add or remove them.
- When a list is generated, the included items are added after the template's own items, and includes can include others in turn.
- Deleting a template warns which templates include it. Those templates still generate, with the missing one left out and named in a warning.
- Example: make a **Toiletries and medications** template with your toiletries and prescriptions. Then include it in **Week away**
  and **Weekend away**. Those lists get the toiletries from one place, and you only update them once.
- Example: if you always travel with your children, either tick **Travelling with kids** with your other templates each time, or
  include it in a **Family trip** template that you tick instead.
- **Export my templates** saves your own templates as a YAML file, and **Import templates** loads one. If a name matches a
  template you already have, you are asked whether to replace it or keep both.

**Categories**

- Categories group items, such as Clothing or Toiletries. All templates share them. Renaming a category does not change lists already made.
- A category can be placed in a group, such as Groceries. Pickers show each group under its own heading.
- **Only when used** keeps a category out of pickers unless the template or list being edited already uses it. Categories that come in with an imported file start this way.

**Backup**

- **Export backup** saves all templates, categories and lists as one file. **Restore backup** replaces everything on this device with that file, after confirmation.
- Your data is kept only in this browser. Use a backup to move to another device. On an iPhone or iPad, add the app to the home
  screen first, because its data is kept apart from Safari.

**Install**

- The **Install** button in the header adds the app to your device. It keeps working offline once it has loaded. On an iPhone, use Share, then Add to Home Screen.

## Your data
Everything stays in your browser; there is no server and no account. To keep it safe or move it to another device:

- the Backup page exports and restores everything (JSON);
- *Export my templates* on the Templates page writes your own and changed templates (YAML);
- *Export* on a list writes just that list (YAML).

On iPhone or iPad, add the app to the home screen before importing, because it is stored separately from Safari.

## Development
    npm install
    npm run dev                        # local server
    npm run check                      # type check
    npm test                           # unit and component tests with coverage
    npx playwright install chromium    # once, before the first end-to-end run
    npm run test:e2e                   # browser tests against a production build

Logic lives in `src/lib`, screens in `src/routes`, and the default templates in `src/lib/defaults.yaml`. Ids in that file are stored in user data, so never change or reuse one.

## Deployment
Pushing to `main` runs all tests and publishes to GitHub Pages. In the repository settings, set the Pages source to *GitHub Actions* first.
