export const DATA_VERSION = 1;

export const SECTIONS = [
    { id: 'pack',    title: 'To pack' },
    { id: 'prepare', title: 'To prepare beforehand' },
] as const;

export type Section = (typeof SECTIONS)[number]['id'];
export type Season  = 'summer' | 'winter';

export interface Category {
    id:           string;
    name:         string;
    group?:       string;
    /** Offered in pickers only by templates or lists that use it. Absent means always offered. */
    onlyWhenUsed?: boolean;
}

export interface TemplateItem {
    id:         string;
    name:       string;
    categoryId: string;
    section:    Section;
    notes:      string;
    season:     Season | null;
}

/** Another template whose items are included. The name is kept so that a missing one can still be named. */
export interface TemplateInclude {
    id:   string;
    name: string;
}

export interface Template {
    id:        string;
    name:      string;
    items:     TemplateItem[];
    includes?: TemplateInclude[];
}

export interface ListCategory extends Category {
    sourceId: string | null;
}

export interface ListItem {
    id:         string;
    name:       string;
    categoryId: string;
    section:    Section;
    notes:      string;
    checked:    boolean;
}

export interface Selection {
    templateId: string;
    season:     Season | null;
}

export interface ListSource extends Selection {
    name: string;
}

export interface ListDetails {
    name:       string;
    departure:  string;
    returnDate: string;
    /** Chosen for the whole list. Lists made before this was set have none, and keep the season of each template. */
    season?:    Season;
}

export interface PackingList extends ListDetails {
    id:         string;
    sources:    ListSource[];
    categories: ListCategory[];
    items:      ListItem[];
    exclusions: string[];
}

export interface Settings {
    completedToBottom:     boolean;
    hideDefaultTemplates?: boolean;
    /** Packs the checklist's categories into columns. Absent means off. */
    compact?:              boolean;
}

/** The user's long-lived data: their own templates and categories plus changes to the shipped defaults. */
export interface LibraryData {
    version:           number;
    templates:         Template[];
    removedTemplates:  string[];
    favoriteTemplates: string[];
    categories:        Category[];
    removedCategories: string[];
    categoryOrder:     string[];
    settings:          Settings;
}

export interface ListsData {
    version: number;
    lists:   PackingList[];
}

export function emptyLibrary(): LibraryData {
    return {
        version:           DATA_VERSION,
        templates:         [],
        removedTemplates:  [],
        favoriteTemplates: [],
        categories:        [],
        removedCategories: [],
        categoryOrder:     [],
        settings:          { completedToBottom: false, hideDefaultTemplates: false },
    };
}

export function emptyLists(): ListsData {
    return { version: DATA_VERSION, lists: [] };
}

export function newId(): string {
    // crypto.randomUUID is unavailable over plain HTTP, e.g. a dev server opened from a phone
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function normalizeName(name: string): string {
    return name.trim().toLowerCase();
}

/** Rearranges the entries named by orderedIds among the positions they occupy, leaving all others in place. */
export function reorderSubset<T extends { id: string }>(all: T[], orderedIds: string[]): T[] {
    const moved = new Set(orderedIds);
    const queue = orderedIds.map((id) => all.find((entry) => entry.id === id)).filter((entry) => entry !== undefined);
    return all.map((entry) => (moved.has(entry.id) ? queue.shift()! : entry));
}
