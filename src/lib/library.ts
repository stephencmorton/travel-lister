import { DEFAULTS, type Defaults } from './defaults';
import { newId, normalizeName, reorderSubset, type Category, type LibraryData, type Template } from './model';
import { templateSignature, type TemplatesFile } from './yaml';

/** The templates and categories the app works with: defaults combined with the user's changes. */
export interface Library {
    categories: Category[];
    templates:  Template[];
}

/** Points each include at the template it names, by id or else by name. Unmatched includes are kept as stored. */
function resolveIncludes(templates: Template[]): Template[] {
    const byId   = new Map(templates.map((t) => [t.id, t]));
    const byName = new Map(templates.map((t) => [normalizeName(t.name), t]));
    return templates.map((t) => (t.includes ? {
        ...t,
        includes: t.includes.map((include) => {
            const target = byId.get(include.id) ?? byName.get(normalizeName(include.name));
            return target ? { id: target.id, name: target.name } : include;
        }),
    } : t));
}

export function resolveLibrary(data: LibraryData, defaults: Defaults = DEFAULTS): Library {
    const changedTemplates = new Map(data.templates.map((t) => [t.id, t]));
    const defaultTemplates = new Set(defaults.templates.map((t) => t.id));
    // includes resolve against every template, including hidden defaults
    const everything       = resolveIncludes([
        ...defaults.templates.filter((t) => !data.removedTemplates.includes(t.id)).map((t) => changedTemplates.get(t.id) ?? t),
        ...data.templates.filter((t) => !defaultTemplates.has(t.id)),
    ]);
    const templates        = everything
        .filter((t) => !defaultTemplates.has(t.id) || changedTemplates.has(t.id) || !data.settings.hideDefaultTemplates || data.favoriteTemplates.includes(t.id))
        .sort((a, b) => a.name.localeCompare(b.name));

    const changed    = new Map(data.categories.map((c) => [c.id, c]));
    const shipped    = new Set(defaults.categories.map((c) => c.id));
    const userOwned  = new Map(data.categories.map((c) => [normalizeName(c.name), c.id]));
    const categories = data.categories.filter((c) => !shipped.has(c.id));
    const aliases    = new Map<string, string>();
    const referenced = new Set(templates.flatMap((t) => t.items.map((item) => item.categoryId)));

    for (const category of defaults.categories) {
        const own   = changed.get(category.id);
        const clash = userOwned.get(normalizeName(category.name));
        if (own) {
            categories.push(own);
        } else if (clash) {
            // a user category with the same name stands in for the default one
            aliases.set(category.id, clash);
        } else if (!data.removedCategories.includes(category.id) || referenced.has(category.id)) {
            categories.push(category);
        }
    }

    // show items with an unknown category (e.g. data from a newer version) rather than hiding them
    const known = new Set([...categories.map((c) => c.id), ...aliases.keys()]);
    categories.push(...[...referenced].filter((id) => !known.has(id)).map((id) => ({ id, name: 'Uncategorized' })));

    const position = (c: Category) => {
        const index = data.categoryOrder.indexOf(c.id);
        if (index >= 0) {
            return index;
        }
        const fallback = defaults.categories.findIndex((d) => d.id === c.id);
        return data.categoryOrder.length + (fallback >= 0 ? fallback : defaults.categories.length);
    };

    return {
        categories: categories.sort((a, b) => position(a) - position(b)),
        templates:  templates.map((t) => ({ ...t, items: t.items.map((item) => ({ ...item, categoryId: aliases.get(item.categoryId) ?? item.categoryId })) })),
    };
}

/** The library including any default templates that are currently hidden. */
export function resolveAll(data: LibraryData, defaults: Defaults = DEFAULTS): Library {
    return resolveLibrary({ ...data, settings: { ...data.settings, hideDefaultTemplates: false } }, defaults);
}

export function isDefaultTemplate(id: string, defaults: Defaults = DEFAULTS): boolean {
    return defaults.templates.some((t) => t.id === id);
}

export function saveTemplate(data: LibraryData, template: Template): LibraryData {
    const exists    = data.templates.some((t) => t.id === template.id);
    const templates = exists ? data.templates.map((t) => (t.id === template.id ? template : t)) : [...data.templates, template];
    return { ...data, templates };
}

export function createTemplate(data: LibraryData, name: string): { data: LibraryData; id: string } {
    const template = { id: newId(), name: name.trim() || 'New template', items: [] };
    return { data: saveTemplate(data, template), id: template.id };
}

export function duplicateTemplate(data: LibraryData, id: string, defaults: Defaults = DEFAULTS): { data: LibraryData; id: string } {
    const source = resolveAll(data, defaults).templates.find((t) => t.id === id);
    if (!source) {
        throw new Error('That template no longer exists.');
    }
    const copy = { id: newId(), name: `${source.name} (copy)`, items: source.items.map((item) => ({ ...item, id: newId() })), includes: source.includes };
    return { data: saveTemplate(data, copy), id: copy.id };
}

/** Removes a template. Templates that include it keep the reference, now under its current name, and warn that it is missing. */
export function deleteTemplate(data: LibraryData, id: string, defaults: Defaults = DEFAULTS): LibraryData {
    const name      = resolveAll(data, defaults).templates.find((t) => t.id === id)?.name;
    const templates = data.templates.filter((t) => t.id !== id).map((t) => (t.includes?.some((include) => include.id === id) && name ? {
        ...t,
        includes: t.includes.map((include) => (include.id === id ? { ...include, name } : include)),
    } : t));
    return {
        ...data,
        templates,
        removedTemplates:  isDefaultTemplate(id, defaults) ? [...data.removedTemplates, id] : data.removedTemplates,
        favoriteTemplates: data.favoriteTemplates.filter((favorite) => favorite !== id),
    };
}

/** The templates that include the given one. */
export function templatesIncluding(library: Library, id: string): Template[] {
    return library.templates.filter((t) => t.includes?.some((include) => include.id === id));
}

export function setTemplateFavorite(data: LibraryData, id: string, favorite: boolean): LibraryData {
    const favorites = data.favoriteTemplates.filter((other) => other !== id);
    return { ...data, favoriteTemplates: favorite ? [...favorites, id] : favorites };
}

/** Applies changes to one category, which must exist in the library. */
function changeCategory(data: LibraryData, id: string, changes: Partial<Category>, defaults: Defaults): LibraryData {
    const existing = resolveLibrary(data, defaults).categories.find((c) => c.id === id);
    if (!existing) {
        throw new Error('That category no longer exists.');
    }
    return { ...data, categories: [...data.categories.filter((c) => c.id !== id), { ...existing, ...changes }] };
}

/** Puts a category in a named group (such as Groceries), or in no group when the name is blank. */
export function setCategoryGroup(data: LibraryData, id: string, group: string, defaults: Defaults = DEFAULTS): LibraryData {
    return changeCategory(data, id, { group: group.trim() || undefined }, defaults);
}

/** Offers a category in pickers only where the template or list already uses it. */
export function setCategoryOnlyWhenUsed(data: LibraryData, id: string, onlyWhenUsed: boolean, defaults: Defaults = DEFAULTS): LibraryData {
    return changeCategory(data, id, { onlyWhenUsed: onlyWhenUsed || undefined }, defaults);
}

function validCategoryName(library: Library, name: string, ownId: string | null): string {
    const trimmed = name.trim();
    if (!trimmed) {
        throw new Error('A category needs a name.');
    }
    if (library.categories.some((c) => c.id !== ownId && normalizeName(c.name) === normalizeName(trimmed))) {
        throw new Error(`There is already a category called "${trimmed}".`);
    }
    return trimmed;
}

export function createCategory(data: LibraryData, name: string, defaults: Defaults = DEFAULTS): LibraryData {
    const library  = resolveLibrary(data, defaults);
    const category = { id: newId(), name: validCategoryName(library, name, null) };
    return {
        ...data,
        categories:    [...data.categories, category],
        categoryOrder: [...library.categories.map((c) => c.id), category.id],
    };
}

export function renameCategory(data: LibraryData, id: string, name: string, defaults: Defaults = DEFAULTS): LibraryData {
    const library  = resolveLibrary(data, defaults);
    const category = { ...library.categories.find((c) => c.id === id), id, name: validCategoryName(library, name, id) };
    return { ...data, categories: [...data.categories.filter((c) => c.id !== id), category] };
}

export function templatesUsingCategory(library: Library, id: string): Template[] {
    return library.templates.filter((t) => t.items.some((item) => item.categoryId === id));
}

export function deleteCategory(data: LibraryData, id: string, defaults: Defaults = DEFAULTS): LibraryData {
    const users = templatesUsingCategory(resolveAll(data, defaults), id);
    if (users.length > 0) {
        const note = data.settings.hideDefaultTemplates ? ' Hidden default templates count too.' : '';
        throw new Error(`This category is used by: ${users.map((t) => t.name).join(', ')}.${note}`);
    }
    return {
        ...data,
        categories:        data.categories.filter((c) => c.id !== id),
        removedCategories: defaults.categories.some((c) => c.id === id) ? [...data.removedCategories, id] : data.removedCategories,
        categoryOrder:     data.categoryOrder.filter((other) => other !== id),
    };
}

export function reorderCategories(data: LibraryData, orderedIds: string[], defaults: Defaults = DEFAULTS): LibraryData {
    return { ...data, categoryOrder: reorderSubset(resolveLibrary(data, defaults).categories, orderedIds).map((c) => c.id) };
}

/** The templates the user created or changed, which are what a templates file carries. */
export function ownTemplates(data: LibraryData, defaults: Defaults = DEFAULTS): Template[] {
    return resolveAll(data, defaults).templates.filter((t) => data.templates.some((own) => own.id === t.id));
}

/** Pairs each template in a file with the existing template of the same name, if there is one. */
function matchTemplates(library: Library, file: TemplatesFile) {
    const unmatched = [...library.templates];
    return file.templates.map((incoming) => {
        const index     = unmatched.findIndex((t) => normalizeName(t.name) === normalizeName(incoming.name));
        const existing  = index < 0 ? undefined : unmatched.splice(index, 1)[0];
        const identical = existing !== undefined && templateSignature(existing, library.categories) === templateSignature(incoming);
        return { incoming, existing, identical };
    });
}

/** Names of templates in the file that differ from an existing template of the same name. */
export function clashingTemplates(data: LibraryData, file: TemplatesFile, defaults: Defaults = DEFAULTS): string[] {
    return matchTemplates(resolveAll(data, defaults), file).filter((m) => m.existing && !m.identical).map((m) => m.existing!.name);
}

export function importTemplates(data: LibraryData, file: TemplatesFile, onClash: 'replace' | 'keep', defaults: Defaults = DEFAULTS): LibraryData {
    const library = resolveAll(data, defaults);
    const ids     = new Map(library.categories.map((c) => [normalizeName(c.name), c.id]));
    let   result  = data;

    const categoryId = (name: string, group?: string): string => {
        const key = normalizeName(name);
        if (!ids.has(key)) {
            const deleted = defaults.categories.find((c) => result.removedCategories.includes(c.id) && normalizeName(c.name) === key);
            const id      = deleted?.id ?? newId();
            result        = deleted
                ? { ...result, removedCategories: result.removedCategories.filter((other) => other !== id) }
                : { ...result, categories: [...result.categories, { id, name, ...(group && { group }), onlyWhenUsed: true }] };
            ids.set(key, id);
        }
        return ids.get(key)!;
    };

    const ordered = [...new Set(file.categories.map((c) => categoryId(c.name, c.group)))];
    const matches = matchTemplates(library, file).map((match) => {
        const replace = match.existing !== undefined && onClash === 'replace';
        return { ...match, replace, id: match.identical || replace ? match.existing!.id : newId() };
    });
    // include names resolve to the file's own templates first, then to the library's; a name nothing matches is kept for later
    const known   = new Map(library.templates.map((t) => [normalizeName(t.name), t.id]));
    matches.forEach((match) => known.set(normalizeName(match.incoming.name), match.id));
    for (const { incoming, existing, identical, replace, id } of matches) {
        if (identical) {
            continue;
        }
        const includes = (incoming.include ?? []).map((name) => ({ id: known.get(normalizeName(name)) ?? newId(), name }));
        result         = saveTemplate(result, {
            id,
            name:  existing && !replace ? `${incoming.name} (imported)` : incoming.name,
            items: incoming.items.map(({ category, ...item }) => ({ ...item, id: newId(), categoryId: categoryId(category) })),
            ...(includes.length > 0 && { includes }),
        });
    }
    // the file's category order applies to the categories it names
    return reorderCategories(result, ordered, defaults);
}
