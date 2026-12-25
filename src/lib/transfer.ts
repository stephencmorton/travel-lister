import { DATA_VERSION, type LibraryData, type ListsData, type PackingList } from './model';

const APP = 'travel-lister';

type Check = (value: unknown, path: string) => void;

function fail(path: string): never {
    throw new Error(`The data is damaged or incomplete (at ${path}).`);
}

const text: Check = (value, path) => {
    if (typeof value !== 'string') {
        fail(path);
    }
};

const flag: Check = (value, path) => {
    if (typeof value !== 'boolean') {
        fail(path);
    }
};

const oneOf = (...allowed: unknown[]): Check => (value, path) => {
    if (!allowed.includes(value)) {
        fail(path);
    }
};

const list = (check: Check): Check => (value, path) => {
    if (!Array.isArray(value)) {
        fail(path);
    }
    value.forEach((entry, i) => check(entry, `${path}[${i}]`));
};

const record = (fields: Record<string, Check>): Check => (value, path) => {
    if (typeof value !== 'object' || value === null) {
        fail(path);
    }
    for (const [key, check] of Object.entries(fields)) {
        check((value as Record<string, unknown>)[key], `${path}.${key}`);
    }
};

/** A list of records whose ids must all differ. */
const collection = (fields: Record<string, Check>): Check => (value, path) => {
    list(record({ id: text, ...fields }))(value, path);
    const ids = (value as { id: string }[]).map((entry) => entry.id);
    if (new Set(ids).size !== ids.length) {
        fail(`${path}: duplicate id`);
    }
};

const section  = oneOf('pack', 'prepare');
const season   = oneOf(null, 'summer', 'winter');
const template = { name: text, items: collection({ name: text, categoryId: text, section, notes: text, season }) };

const packingShape = record({
    id:         text,
    name:       text,
    departure:  text,
    returnDate: text,
    sources:    list(record({ templateId: text, name: text, season })),
    categories: collection({ name: text, sourceId: (value, path) => value === null || text(value, path) }),
    items:      collection({ name: text, categoryId: text, section, notes: text, checked: flag }),
    exclusions: list(text),
});

const packing: Check = (value, path) => {
    packingShape(value, path);
    const { categories, items } = value as PackingList;
    if (items.some((item) => !categories.some((c) => c.id === item.categoryId))) {
        fail(`${path}.items`);
    }
};

const version: Check = (value) => {
    if (value !== DATA_VERSION) {
        throw new Error(`This data has version ${value}, which this version of the app cannot read.`);
    }
};

const libraryShape = record({
    templates:         collection(template),
    removedTemplates:  list(text),
    categories:        collection({ name: text }),
    removedCategories: list(text),
    categoryOrder:     list(text),
    settings:          record({ completedToBottom: flag }),
});

const listsShape: Check = (value, path) => {
    // checks each list in full, then that their ids differ
    record({ lists: list(packing) })(value, path);
    collection({})((value as ListsData).lists, `${path}.lists`);
};

function parseJson(source: string): Record<string, unknown> {
    let value: unknown;
    try {
        value = JSON.parse(source);
    } catch {
        throw new Error('The data is not valid JSON.');
    }
    record({})(value, 'file');
    return value as Record<string, unknown>;
}

// The version is checked first so that newer data is reported as such, not as damaged
function checkLibrary(value: unknown): LibraryData {
    record({ version })(value, 'library');
    libraryShape(value, 'library');
    return value as LibraryData;
}

function checkLists(value: unknown): ListsData {
    record({ version })(value, 'lists');
    listsShape(value, 'lists');
    return value as ListsData;
}

export function parseLibrary(source: string): LibraryData {
    return checkLibrary(parseJson(source));
}

export function parseLists(source: string): ListsData {
    return checkLists(parseJson(source));
}

export function exportBackup(library: LibraryData, lists: ListsData): string {
    return JSON.stringify({ app: APP, kind: 'backup', version: DATA_VERSION, library, lists }, null, 4);
}

export function exportList(packingList: PackingList): string {
    return JSON.stringify({ app: APP, kind: 'list', version: DATA_VERSION, list: packingList }, null, 4);
}

function parseFile(source: string, kind: 'backup' | 'list'): Record<string, unknown> {
    const file = parseJson(source);
    if (file.app !== APP) {
        throw new Error('This file was not exported by Travel Lister.');
    }
    if (file.kind !== kind) {
        throw new Error(file.kind === 'list' ? 'This is a single list. Import it from the Lists page.' : 'This is a full backup. Restore it from the Backup page.');
    }
    version(file.version, 'file');
    return file;
}

export function parseBackup(source: string): { library: LibraryData; lists: ListsData } {
    const file = parseFile(source, 'backup');
    return { library: checkLibrary(file.library), lists: checkLists(file.lists) };
}

export function parseListFile(source: string): PackingList {
    const file = parseFile(source, 'list');
    packing(file.list, 'list');
    return file.list as PackingList;
}
