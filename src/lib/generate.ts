import type { Library } from './library';
import {
    newId, normalizeName, reorderSubset, SECTIONS,
    type Category, type ListCategory, type ListDetails, type ListItem, type PackingList, type Season, type Section, type Selection, type Template,
} from './model';

export type NewItem = Pick<ListItem, 'name' | 'categoryId' | 'section' | 'notes'>;

export interface ItemGroup {
    category: ListCategory;
    items:    ListItem[];
}

export interface SectionGroup {
    id:     Section;
    title:  string;
    groups: ItemGroup[];
}

/** Finds the list's copy of a shared category, adding it at the end if the list has none. */
export function ensureListCategory(list: PackingList, category: Category): { list: PackingList; id: string } {
    const match = list.categories.find((c) => c.sourceId === category.id) ?? list.categories.find((c) => normalizeName(c.name) === normalizeName(category.name));
    if (match) {
        return { list, id: match.id };
    }
    const added = { id: newId(), name: category.name, sourceId: category.id };
    return { list: { ...list, categories: [...list.categories, added] }, id: added.id };
}

/** Appends a template's items to a list, skipping names already present or excluded. */
export function addTemplate(list: PackingList, template: Template, season: Season | null, categories: Category[]): PackingList {
    if (list.sources.some((source) => source.templateId === template.id)) {
        throw new Error(`This list already includes ${template.name}.`);
    }
    const seen   = new Set([...list.items.map((item) => normalizeName(item.name)), ...list.exclusions]);
    let   result = { ...list, items: [...list.items], sources: [...list.sources, { templateId: template.id, name: template.name, season }] };

    for (const item of template.items) {
        const key = normalizeName(item.name);
        if ((item.season !== null && item.season !== season) || seen.has(key)) {
            continue;
        }
        seen.add(key);
        const category = categories.find((c) => c.id === item.categoryId) ?? { id: item.categoryId, name: 'Uncategorized' };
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
        list = addTemplate(list, template, season, library.categories);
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

/** Arranges a list for display by section then category, omitting empty headings. */
export function groupList(list: PackingList, completedToBottom = false): SectionGroup[] {
    return SECTIONS.map(({ id, title }) => ({
        id,
        title,
        groups: list.categories.map((category) => {
            const items = list.items.filter((item) => item.section === id && item.categoryId === category.id);
            return { category, items: completedToBottom ? items.sort((a, b) => Number(a.checked) - Number(b.checked)) : items };
        }).filter((group) => group.items.length > 0),
    })).filter((section) => section.groups.length > 0);
}
