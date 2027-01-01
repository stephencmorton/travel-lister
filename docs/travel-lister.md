# Travel Packing List App — Product Specification

**Status:** Working draft  
**Version:** 0.2  
**Primary application:** Travel packing lists

## 1. Overview

A list-making application based on reusable templates rather than creating lists from scratch.

The primary purpose is travel packing. Users select one or more predefined templates, configure any applicable variations, and generate a unified list.

The generated list:
- Combines items from the selected templates.
- Deduplicates items.
- Organizes items into sections and categories.
- Can be customized independently of its source templates.
- Can be saved, printed, and used as an interactive checklist.

The underlying concept should be sufficiently general to potentially support other types of lists in the future, without compromising the simplicity of the initial travel application.

## 2. Core concepts and data model

### 2.1 Templates

Templates are reusable collections of items.

Examples:
- Weekend getaway
- Week away
- Ski holiday
- Travelling with kids
- Christmas
- Travel electronics
- Hiking holiday
- Caribbean travel

Templates:
- Have a name.
- Contain items.
- Can include other templates. Their items are added after the template's own items when a list is generated, and includes may include others in turn. A missing include is named in a warning and left out; it does not block the list.
- Can optionally have a summer/winter variation.
- Can be selected when generating a new list.
- Can be created, edited, duplicated, and deleted by the user.

The application will include an initial collection of starter templates.

Users can choose to edit an app-provided template directly or create their own copy.

Templates have no internal heading hierarchy. Organization is handled through shared categories and fixed sections.

### 2.2 Template variations

A template may contain:
- Common items, always included.
- Summer-specific items.
- Winter-specific items.

The season is chosen once for the whole list, as Summer or Winter. It applies to every template in the list, and a list cannot be generated until it is chosen. Common items are always included.

Lists made before the season moved to list level keep the season of each template.

More flexible variation mechanisms are outside the initial scope.

### 2.3 Categories

Categories are shared across all templates.

Examples:
- Clothing
- Toiletries
- Electronics
- Travel documents
- Entertainment
- Gifts
- Home preparation

Categories:
- Are managed independently of templates.
- Can be created, renamed, reordered, and deleted.
- Are used to organize items in both templates and generated lists.
- Are flat (no hierarchy) in the initial version.
- May belong to a named group (for example Groceries). Pickers list general categories first, then groups, and the Categories page shows each group under its name. Groups are optional and are not shipped.

Renaming a category updates its name wherever it is referenced in templates.

A category cannot be deleted while any template references it. References in generated lists do not prevent deletion.

Generated lists retain their original category names, even if the corresponding category is subsequently renamed or deleted.

### 2.4 Fixed sections

Every generated travel list has two fixed sections:

1. **To pack**
2. **To prepare beforehand**

Every item belongs to exactly one section.

Templates do not define their own sections; they assign their items to one of these two sections.

### 2.5 Items

Each template item has the following properties:

| Property | Required | Description |
|---|---|---|
| Name | Yes | Item name |
| Category | Yes | One shared category |
| Section | Yes | To pack or To prepare beforehand |
| Notes | No | Optional additional information |

There is no separate quantity field. Quantities can be incorporated into the item name (e.g. "5 pairs of socks").

Each occurrence of an item in a template is independent. Editing an item in one template does not affect identically named items in other templates.

An item belongs to exactly one category.

### 2.6 Default templates

The application ships with default templates. The user's own templates and changes to the defaults are stored separately from them.

The user can hide the default templates they have not changed. Changed defaults and the user's own templates remain.

Templates can be favourited independently of their contents. Favourites are saved with the library data and can be filtered in template management and list creation. Those screens offer mutually exclusive All, My templates, and Favourites views, plus an independent option to hide unchanged defaults. Favourited defaults remain visible when unchanged defaults are hidden. New templates and copies are not favourites automatically; editing a favourited template keeps it favourited.
Hidden templates still count as referencing their categories.

## 3. Generating a list

### 3.1 Workflow

To create a new list:

1. Start a new list.
2. Enter a list name.
3. Optionally enter departure and return dates.
4. Browse the template library.
5. Select any number of templates, each at most once.
6. Choose the season for the list (Summer or Winter).
7. Import the selected templates into the new list's working context.
8. Offer the user the option to enter **template editing mode** to edit the selected templates.
9. If the user accepts, allow them to edit the underlying reusable templates before completing list generation.
10. Generate the combined list.
11. Print out the list.

Template editing mode is optional. The user can decline it and proceed directly to generating the list.

Edits made in template editing mode affect the actual reusable templates, not temporary copies that are discarded after generation. The exception is when the user explicitly chooses to create a personal copy of an app-provided template; edits then affect that copy.

Template selection is entirely manual in the initial version. No guided selection or automatic recommendations.

### 3.2 Deduplication

Items are deduplicated using their names.

Matching rules:
- Case-insensitive comparison.
- Ignore leading and trailing whitespace.
- No fuzzy matching.
- Differently named items are considered distinct.

The first occurrence of an item wins.

This means that if the same item appears in multiple templates, its original category, section, and notes are retained.

The user can subsequently edit its placement or notes in the generated list.

### 3.3 Ordering

The initial generated ordering is determined by template selection order.

- Templates are processed in the order selected.
- Items retain their order within each template.
- Categories initially appear in the order in which they are first encountered.
- Deduplicated items retain the position of their first occurrence.

Users can manually reorder items and categories in the generated list.

Manual ordering is saved.

## 4. Generated lists

A generated list is a persistent, independent document.

It is not a live view of its source templates.

Each generated list stores:
- List name.
- Optional departure and return dates.
- Source template identities and names.
- Selected variations.
- Template selection order.
- Its own collection of items.
- Category and section assignments.
- Item notes.
- Item completion states.
- Manual ordering.
- Exclusions (see below).

Subsequent changes to templates or categories do not affect existing generated lists.

### 4.1 Editing generated lists

Once a list has been generated, the user enters a separate generated-list editing activity.

Users can:
- Add items.
- Edit item names.
- Edit notes.
- Change categories.
- Change sections.
- Remove items.
- Reorder items.
- Reorder categories.

These changes affect only the generated list.

Generated-list editing mode does not provide access to editing the underlying reusable templates.

Editing a generated list never modifies its source templates. Similarly, editing a source template elsewhere never changes an existing generated list.

### 4.2 Adding templates to an existing list

Users can subsequently add another template to an existing generated list.

This is an additive operation, not a regeneration.

Before importing the additional template, the user can optionally enter template editing mode to edit the underlying reusable template. This follows the same rules as template editing during initial list creation.

Once the template has been imported into the existing list, template editing is no longer available from the generated-list editing activity.

Rules for adding a template:
- A list cannot include a template twice, even with a different variation.
- Existing items are not overwritten.
- Existing completion states are preserved.
- Existing manual additions and edits are preserved.
- New items are added in template order.
- Deduplication rules apply.
- Existing item placements remain unchanged.

### 4.3 Excluded items

When a user removes an item from a generated list, the application remembers its normalized name as an exclusion.

This prevents the item from being reintroduced when another template is subsequently added.

Explicitly adding the item manually clears the exclusion.

Exclusions are specific to the generated list and are retained when the list is saved.

### 4.4 Reusing a generated list's template selection

Users can create a new list based on the template selection of an existing generated list.

This creates a fresh list using:
- The same source templates.
- The same template selection order.
- The same seasonal variations.
- The current versions of the source templates.

It does NOT copy:
- Manual additions.
- Manual deletions or exclusions.
- Manual reordering.
- Changes made to individual items in the original generated list.
- Completion states.

The new list is independently generated and starts with all items unchecked.

If a source template has been deleted, it is unavailable for reuse and the user must be informed.

### 4.5 Editing screens

The application always makes clear which activity the user is in, and what a change will affect:
creating a list, editing a template, editing a generated list, or using it as a checklist.

Template and generated-list editing show the items as a readable list, by section and category. Selecting an item opens its properties for editing in place.

## 5. Checklist functionality

Generated lists can be used as interactive checklists.

- Each item can be checked or unchecked.
- Completion states are saved.
- Completed items remain visible.
- Completion status works identically in both sections.
- No automatic removal or movement between sections.

Three display preferences are supported:

1. Keep completed items in their original positions.
2. Move completed items to the bottom of their category.
3. Compact layout: packs the categories into three columns to reduce empty space. Categories may move between columns and read out of their original order, but the packing prefers to keep the original order. The printout is always compact.

The user can:
- Uncheck individual items.
- Clear completion status for the entire list.

No completion percentage, progress bar, or completion summary is required.

## 6. Printing

Printing should use a packing-friendly layout rather than simply reproducing the screen interface.

Requirements:
- Compact formatting to minimize paper.
- Support for multiple columns, packed to reduce empty space as in the compact checklist.
- Clear section and category headings.
- Checkboxes beside items.
- Include notes.
- Sensible page breaks.
- Avoid splitting categories across pages where practical.

Whether checked items should be included by default or whether printing should offer an outstanding-items-only option remains to be decided.

## 7. Template and category management

### 7.1 Template management

Template management is a dedicated activity, separate from working with generated lists.

Users can:
- Create templates.
- Edit templates.
- Duplicate templates.
- Delete templates.

Editing an app-provided template can either modify the original or create a personal copy.

Template editing is also available as an optional step during new-list creation and before importing an additional template into an existing list.

In all cases, edits made in template editing mode affect the underlying reusable template (or the user's personal copy, if one was created).

Template editing is not available from the generated-list editing activity.

Deleting a template:
- Requires confirmation.
- Names the templates that include it. Those keep the reference and warn that it is missing; deletion is not blocked.
- Permanently removes it from the template library.
- Does not affect any previously generated lists.

### 7.2 Category management

Users can:
- Create categories.
- Rename categories.
- Reorder categories.
- Delete categories when no template references them.

Renaming affects all templates using that category.

Generated lists retain their original category names and are unaffected.

## 8. Data storage and portability

The initial application is single-user.

Requirements:
- No login or registration.
- No user accounts.
- No multi-user editing.
- Local-first data storage.
- Manual backup and restore.

Users must be able to:
- Export all application data to a JSON file.
- Restore data from a previously exported JSON file.
- Export their own templates (new ones and changed defaults) with the categories to a YAML file, and import such a file.
- Export a single generated list to a YAML file, and import it without replacing other data.
- Transfer their data between devices using export/import.

YAML files are meant to be readable and editable by hand: they refer to things by name, contain no internal identifiers and leave out empty values.

Importing templates skips identical ones and, for a differing template of the same name, asks whether to replace it or keep both. Importing a list with an existing name asks the same.
A file that cannot be read completely is rejected, saying where the problem is, and changes nothing.

The backup must include:
- Templates.
- Categories.
- Generated lists.
- Completion states.
- Exclusions.
- Ordering.
- Relevant application settings.

The application should not require a backend server for its core functionality.

## 9. Application platform

**Open decision: Web app vs. Progressive Web App vs. native application.**

No implementation choice has been made.

The eventual platform must be evaluated against these requirements:
- Good desktop experience for managing templates and generating lists.
- Good mobile experience for checking items off while packing.
- Reliable local data storage.
- Data portability.
- Offline capability is desirable.
- Printing support.

The platform choice should not prematurely constrain the underlying data model.

## 10. Possible future enhancements

The following are explicitly outside the initial scope.

### Data model and organization
- Hierarchical categories.
- Items belonging to multiple categories.
- More flexible template variations.
- Custom sections.
- More extensive item properties (quantities, priorities, optional items, etc.).

### Template functionality
- Community template library.
- Downloading and sharing templates.
- Guided template selection and recommendations.
- Smarter deduplication using explicit item identities or suggested matching.

### Application functionality
- Cloud synchronization.
- Multi-user support and collaborative editing.
- More advanced print layouts.
- Other list applications, such as groceries, household tasks, and event preparation.
- Using a finished list as a checklist within the app (as an alternative to printing it out).

## 11. Initial scope philosophy

The initial version should prioritize:
- Simple template creation and maintenance.
- Straightforward manual template selection.
- Optional template editing at the appropriate point in the list-creation/import workflow.
- A clear separation between reusable template management and generated-list editing.
- Reliable merging and deduplication.
- Predictable ordering.
- Independence of generated lists from their source templates.
- A pleasant, practical checklist experience.
- Useful printing.
- Reliable local storage and data portability.

Avoid introducing complexity solely to accommodate hypothetical future applications.
