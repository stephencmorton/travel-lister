import type { Library } from './library';
import {
    newId, normalizeName, reorderSubset, SECTIONS,
    type Category, type ListCategory, type ListDetails, type ListItem, type PackingList, type Season, type Section, type Selection, type Template,
} from './model';

export type NewItem = Pick<ListItem, 'name' | 'categoryId' | 'section' | 'notes'>;

export interface ItemGroup<C, I> {
    category: C;
    items:    I[];
}

export interface SectionGroup<C, I> {
    id:     Section;
    title:  string;
    groups: ItemGroup<C, I>[];
}

/** Finds the list's copy of a shared category, adding it at the end if the list has none. */
export function ensureListCategory(list: PackingList, category: Category): { list: PackingList; id: string } {
    const match = list.categories.find((c) => c.sourceId === category.id) ?? list.categories.find((c) => normalizeName(c.name) === normalizeName(category.name));
    if (match) {
        return { list, id: match.id };
    }
    const added = { id: newId(), name: category.name, sourceId: category.id, ...(category.group && { group: category.group }) };
    return { list: { ...list, categories: [...list.categories, added] }, id: added.id };
}

/** A template's items followed by those of the templates it includes, each template once. Missing includes are named. */
export function expandIncludes(template: Template, templates: Template[]): { items: Template['items']; missing: string[] } {
    const items:   Template['items'] = [];
    const missing: string[]          = [];
    const visited                    = new Set<string>();
    const visit = (current: Template) => {
        if (visited.has(current.id)) {
            return;
        }
        visited.add(current.id);
        items.push(...current.items);
        for (const include of current.includes ?? []) {
            const found = templates.find((t) => t.id === include.id);
            if (found) {
                visit(found);
            } else {
                missing.push(include.name);
            }
        }
    };
    visit(template);
    return { items, missing };
}

/** Appends a template's items, and those it includes, to a list, skipping names already present or excluded. */
export function addTemplate(list: PackingList, template: Template, season: Season | null, library: Library): PackingList {
    if (list.sources.some((source) => source.templateId === template.id)) {
        throw new Error(`This list already includes ${template.name}.`);
    }
    const seen   = new Set([...list.items.map((item) => normalizeName(item.name)), ...list.exclusions]);
    let   result = { ...list, items: [...list.items], sources: [...list.sources, { templateId: template.id, name: template.name, season }] };

    for (const item of expandIncludes(template, library.templates).items) {
        const key = normalizeName(item.name);
        if ((item.season !== null && item.season !== season) || seen.has(key)) {
            continue;
        }
        seen.add(key);
        const category = library.categories.find((c) => c.id === item.categoryId) ?? { id: item.categoryId, name: 'Uncategorized' };
        const ensured  = ensureListCategory(result, category);
        result         = ensured.list;
        result.items.push({ id: newId(), name: item.name.trim(), categoryId: ensured.id, section: item.section, notes: item.notes, checked: false });
    }
    return result;
}

export function generateList(details: ListDetails, selections: Selection[], library: Library): PackingList {
    let list: PackingList = { ...details, id: newId(), sources: [], categories: [], items: [], exclusions: [] };
    for (const { templateId, season } of selections) {
        const template = library.templates.find((t) => t.id === templateId);
        if (!template) {
            throw new Error('A selected template no longer exists.');
        }
        list = addTemplate(list, template, details.season ?? season, library);
    }
    return list;
}

/** The template selection of an existing list, minus templates that have since been deleted. */
export function reuseSelection(list: PackingList, library: Library): { selections: Selection[]; missing: string[] } {
    const exists = (templateId: string) => library.templates.some((t) => t.id === templateId);
    // a list saved before repeats were refused may name a template twice
    const sources = list.sources.filter((source, i) => list.sources.findIndex((s) => s.templateId === source.templateId) === i);
    return {
        selections: sources.filter((s) => exists(s.templateId)).map(({ templateId, season }) => ({ templateId, season })),
        missing:    sources.filter((s) => !exists(s.templateId)).map((s) => s.name),
    };
}

function withoutExclusion(list: PackingList, name: string): string[] {
    return list.exclusions.filter((excluded) => excluded !== normalizeName(name));
}

export function addItem(list: PackingList, item: NewItem): PackingList {
    const added = { ...item, id: newId(), name: item.name.trim(), checked: false };
    return { ...list, items: [...list.items, added], exclusions: withoutExclusion(list, item.name) };
}

export function updateItem(list: PackingList, id: string, changes: Partial<ListItem>): PackingList {
    const renamed = changes.name !== undefined;
    return {
        ...list,
        items:      list.items.map((item) => (item.id === id ? { ...item, ...changes, name: (changes.name ?? item.name).trim() } : item)),
        exclusions: renamed ? withoutExclusion(list, changes.name!) : list.exclusions,
    };
}

export function removeItem(list: PackingList, id: string): PackingList {
    const removed = list.items.find((item) => item.id === id);
    if (!removed) {
        return list;
    }
    const items = list.items.filter((item) => item.id !== id);
    const key   = normalizeName(removed.name);
    const gone  = !items.some((item) => normalizeName(item.name) === key) && !list.exclusions.includes(key);
    return { ...list, items, exclusions: gone ? [...list.exclusions, key] : list.exclusions };
}

export function reorderItems(list: PackingList, orderedIds: string[]): PackingList {
    return { ...list, items: reorderSubset(list.items, orderedIds) };
}

export function reorderListCategories(list: PackingList, orderedIds: string[]): PackingList {
    return { ...list, categories: reorderSubset(list.categories, orderedIds) };
}

export function clearChecks(list: PackingList): PackingList {
    return { ...list, items: list.items.map((item) => ({ ...item, checked: false })) };
}

/** Arranges items by section then category, in the order of the categories given, omitting empty headings. */
export function groupItems<C extends Category, I extends { section: Section; categoryId: string }>(categories: C[], items: I[]): SectionGroup<C, I>[] {
    return SECTIONS.map(({ id, title }) => ({
        id,
        title,
        groups: categories
            .map((category) => ({ category, items: items.filter((item) => item.section === id && item.categoryId === category.id) }))
            .filter((group) => group.items.length > 0),
    })).filter((section) => section.groups.length > 0);
}

export function groupList(list: PackingList, completedToBottom = false): SectionGroup<ListCategory, ListItem>[] {
    const sections = groupItems(list.categories, list.items);
    if (completedToBottom) {
        sections.forEach((section) => section.groups.forEach((group) => group.items.sort((a, b) => Number(a.checked) - Number(b.checked))));
    }
    return sections;
}

/** Categories in the order a picker offers them: general ones, then groups in use, then other groups. */
export function pickerOrder<C extends Category>(categories: C[], used: Category[]): C[] {
    const inUse = new Set(used.map((c) => c.group));
    const rank  = (c: Category) => (!c.group ? 0 : inUse.has(c.group) ? 1 : 2);
    return [...categories].sort((a, b) => rank(a) - rank(b) || (a.group ?? '').localeCompare(b.group ?? ''));
}

/** A template's categories in the order first used, which is the order a generated list gets. */
export function usedCategories(items: { categoryId: string }[], categories: Category[]): Category[] {
    return [...new Set(items.map((item) => item.categoryId))].flatMap((id) => categories.find((c) => c.id === id) ?? []);
}

/** Regroups a template's items so that categories are first used in the order given. */
export function reorderTemplateCategories<I extends { categoryId: string }>(items: I[], orderedIds: string[]): I[] {
    return [...items].sort((a, b) => orderedIds.indexOf(a.categoryId) - orderedIds.indexOf(b.categoryId));
}
