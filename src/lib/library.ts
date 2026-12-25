import { DEFAULTS, type Defaults } from './defaults';
import { newId, normalizeName, reorderSubset, type Category, type LibraryData, type Template } from './model';

/** The templates and categories the app works with: defaults combined with the user's changes. */
export interface Library {
    categories: Category[];
    templates:  Template[];
}

export function resolveLibrary(data: LibraryData, defaults: Defaults = DEFAULTS): Library {
    const changedTemplates = new Map(data.templates.map((t) => [t.id, t]));
    const defaultTemplates = new Set(defaults.templates.map((t) => t.id));
    const templates        = [
        ...defaults.templates.filter((t) => !data.removedTemplates.includes(t.id)).map((t) => changedTemplates.get(t.id) ?? t),
        ...data.templates.filter((t) => !defaultTemplates.has(t.id)),
    ];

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
    const source = resolveLibrary(data, defaults).templates.find((t) => t.id === id);
    if (!source) {
        throw new Error('That template no longer exists.');
    }
    const copy = { id: newId(), name: `${source.name} (copy)`, items: source.items.map((item) => ({ ...item, id: newId() })) };
    return { data: saveTemplate(data, copy), id: copy.id };
}

export function deleteTemplate(data: LibraryData, id: string, defaults: Defaults = DEFAULTS): LibraryData {
    return {
        ...data,
        templates:        data.templates.filter((t) => t.id !== id),
        removedTemplates: isDefaultTemplate(id, defaults) ? [...data.removedTemplates, id] : data.removedTemplates,
    };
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
    const category = { id, name: validCategoryName(resolveLibrary(data, defaults), name, id) };
    return { ...data, categories: [...data.categories.filter((c) => c.id !== id), category] };
}

export function templatesUsingCategory(library: Library, id: string): Template[] {
    return library.templates.filter((t) => t.items.some((item) => item.categoryId === id));
}

export function deleteCategory(data: LibraryData, id: string, defaults: Defaults = DEFAULTS): LibraryData {
    const users = templatesUsingCategory(resolveLibrary(data, defaults), id);
    if (users.length > 0) {
        throw new Error(`This category is used by: ${users.map((t) => t.name).join(', ')}.`);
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
