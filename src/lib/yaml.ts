import { parse, stringify } from 'yaml';
import type { Library } from './library';
import { newId, normalizeName, SECTIONS, type Category, type ListCategory, type PackingList, type Season, type Section, type Template, type TemplateItem } from './model';

/** A template item as written in a file: its category is a name and it has no id. */
export type FileItem = Omit<TemplateItem, 'id' | 'categoryId'> & { category: string };

export interface FileTemplate {
    name:     string;
    items:    FileItem[];
    include?: string[];
}

/** A category as written in a file: its name, and optionally the group it belongs to. */
export interface FileCategory {
    name:   string;
    group?: string;
}

export interface TemplatesFile {
    categories: FileCategory[];
    templates:  FileTemplate[];
}

const KIND_KEY     = 'travel-lister';
const SECTION_KEYS = { pack: 'to pack', prepare: 'to prepare' } as const;

interface Entry {
    name:    string;
    notes:   string;
    season?: Season | null;
    done?:   boolean;
}

/** Items with only a name are written as plain text; empty properties are left out. */
function writeItem({ name, notes, season, done }: Entry) {
    return notes || season || done ? { name, ...(notes && { notes }), ...(season && { season }), ...(done && { done }) } : name;
}

/** Builds the "to pack" and "to prepare" blocks, each mapping category names to items. */
function writeSections<I extends Entry & { section: Section }>(items: I[], categoryName: (item: I) => string, categoryOrder: string[]) {
    return Object.fromEntries(SECTIONS.flatMap(({ id }) => {
        const inSection = items.filter((item) => item.section === id);
        const groups    = categoryOrder
            .map((category) => [category, inSection.filter((item) => categoryName(item) === category).map(writeItem)] as const)
            .filter(([, entries]) => entries.length > 0);
        return groups.length > 0 ? [[SECTION_KEYS[id], Object.fromEntries(groups)]] : [];
    }));
}

function write(document: object): string {
    return stringify(document, { lineWidth: 0 });
}

function templateDocument(template: FileTemplate) {
    const order = [...new Set(template.items.map((item) => item.category))];
    return { name: template.name, ...(template.include?.length ? { include: template.include } : {}), ...writeSections(template.items, (item) => item.category, order) };
}

/** A comparable form of a template that ignores ids. Pass categories for a stored template. */
export function templateSignature(template: Template | FileTemplate, categories: Category[] = []): string {
    const items   = template.items.map((item) => ('category' in item ? item : { ...item, category: categories.find((c) => c.id === item.categoryId)?.name ?? '' }));
    const include = (template as Template).includes?.map((t) => t.name) ?? (template as FileTemplate).include;
    return write(templateDocument({ name: template.name, include, items }));
}

export function templatesToYaml(categories: Category[], templates: Template[]): string {
    const named = templates.map((t) => ({
        name:    t.name,
        include: t.includes?.map((include) => include.name),
        items:   t.items.map((item) => ({ ...item, category: categories.find((c) => c.id === item.categoryId)!.name })),
    }));
    const written = categories.map((c) => (c.group ? { name: c.name, group: c.group } : c.name));
    return write({ [KIND_KEY]: 'templates', categories: written, templates: named.map(templateDocument) });
}

function fail(path: string, problem: string): never {
    throw new Error(`${path}: ${problem}`);
}

function asText(value: unknown, path: string): string {
    if (typeof value !== 'string' || !value.trim()) {
        fail(path, 'expected some text');
    }
    return value.trim();
}

/** An omitted or empty entry counts as an empty list. */
function asList(value: unknown, path: string): unknown[] {
    if (value === undefined || value === '') {
        return [];
    }
    return Array.isArray(value) ? value : fail(path, 'expected a list');
}

/** Checks for a mapping with no unexpected keys, so that a typo cannot silently lose data. */
function asMap(value: unknown, path: string, allowed?: string[]): Record<string, unknown> {
    if (value === undefined || value === '') {
        return {};
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        fail(path, 'expected "key: value" entries');
    }
    const unknown = allowed && Object.keys(value).find((key) => !allowed.includes(key));
    if (unknown) {
        fail(path, `unknown entry "${unknown}" (expected ${allowed.join(', ')})`);
    }
    return value as Record<string, unknown>;
}

function asSeason(value: unknown, path: string): Season | null {
    if (value === undefined || value === '') {
        return null;
    }
    return value === 'summer' || value === 'winter' ? value : fail(path, 'season must be summer or winter');
}

function readSections(document: Record<string, unknown>, path: string, extra: 'season' | 'done') {
    return SECTIONS.flatMap(({ id }) => {
        const key = SECTION_KEYS[id];
        return Object.entries(asMap(document[key], `${path}${key}`)).flatMap(([category, entries]) =>
            asList(entries, `${path}${key}.${category}`).map((entry, i) => {
                const at     = `${path}${key}.${category}[${i + 1}]`;
                const fields = typeof entry === 'string' ? { name: entry } : asMap(entry, at, ['name', 'notes', extra]);
                if (fields.done !== undefined && fields.done !== 'true' && fields.done !== 'false') {
                    fail(at, 'done must be true or false');
                }
                return {
                    name:     asText(fields.name, at),
                    notes:    fields.notes === undefined || fields.notes === '' ? '' : asText(fields.notes, at),
                    season:   asSeason(fields.season, at),
                    checked:  fields.done === 'true',
                    category: category.trim(),
                    section:  id as Section,
                };
            }),
        );
    });
}

/** Reads a file of the given kind. Every value is read as text, so names such as 2025 or true stay names. */
function read(source: string, kind: 'templates' | 'list' | 'defaults', allowed: string[]): Record<string, unknown> {
    let value: unknown;
    try {
        value = parse(source, { schema: 'failsafe' });
    } catch (cause) {
        throw new Error(`The file is not valid YAML. ${(cause as Error).message}`);
    }
    const found = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[KIND_KEY] : undefined;
    if (found !== kind) {
        const hint = { templates: 'Import it from the Templates page.', list: 'Import it from the Lists page.' }[found as string];
        throw new Error(hint ? `This is a ${found} file. ${hint}` : `This is not a Travel Lister ${kind} file.`);
    }
    return asMap(value, 'file', [KIND_KEY, ...allowed]);
}

function readTemplate(value: unknown, path: string, allowed: string[] = []) {
    const template = asMap(value, path, ['name', 'include', ...Object.values(SECTION_KEYS), ...allowed]);
    const items    = readSections(template, `${path}.`, 'season').map(({ checked, ...item }) => item);
    const include  = asList(template.include, `${path}.include`).map((name, i) => asText(name, `${path}.include[${i + 1}]`));
    return { id: template.id, name: asText(template.name, `${path}.name`), items, include };
}

function readCategory(value: unknown, path: string): FileCategory {
    const fields = typeof value === 'string' ? { name: value } : asMap(value, path, ['name', 'group']);
    const group  = fields.group === undefined || fields.group === '' ? {} : { group: asText(fields.group, `${path}.group`) };
    return { name: asText(fields.name, path), ...group };
}

export function parseTemplatesFile(source: string): TemplatesFile {
    const file = read(source, 'templates', ['categories', 'templates']);
    return {
        categories: asList(file.categories, 'categories').map((value, i) => readCategory(value, `categories[${i + 1}]`)),
        templates:  asList(file.templates, 'templates').map((value, i) => {
            const { name, items, include } = readTemplate(value, `templates[${i + 1}]`);
            return { name, items, include };
        }),
    };
}

/** Reads the shipped defaults, which carry ids because the user's changes are stored against them. Includes are written by name. */
export function parseDefaults(source: string): { categories: Category[]; templates: Template[] } {
    const file       = read(source, 'defaults', ['categories', 'templates']);
    const categories = asList(file.categories, 'categories').map((value, i) => {
        const fields = asMap(value, `categories[${i + 1}]`, ['id', 'name']);
        return { id: asText(fields.id, `categories[${i + 1}].id`), name: asText(fields.name, `categories[${i + 1}].name`) };
    });
    const parsed     = asList(file.templates, 'templates').map((value, i) => {
        const template = readTemplate(value, `templates[${i + 1}]`, ['id']);
        return { ...template, id: asText(template.id, `templates[${i + 1}].id`) };
    });
    const ids        = new Map(parsed.map((template) => [template.name, template.id]));
    return {
        categories,
        templates: parsed.map(({ id, name, items, include }) => ({
            id,
            name,
            items:    items.map(({ category, ...item }) => ({
                ...item,
                id:         `${id}-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                categoryId: categories.find((c) => c.name === category)?.id ?? fail(name, `unknown category "${category}"`),
            })),
            includes: include.map((includeName) => ({ id: ids.get(includeName) ?? fail(name, `unknown template "${includeName}"`), name: includeName })),
        })),
    };
}

export function listToYaml(list: PackingList): string {
    const named = list.categories.map((c) => c.name);
    const items = list.items.map(({ checked, ...item }) => ({ ...item, done: checked }));
    return write({
        [KIND_KEY]: 'list',
        name:       list.name,
        ...(list.season && { season: list.season }),
        ...(list.departure && { departure: list.departure }),
        ...(list.returnDate && { return: list.returnDate }),
        ...(list.sources.length > 0 && { templates: list.sources.map(({ name, season }) => (season ? { name, season } : name)) }),
        ...writeSections(items, (item) => list.categories.find((c) => c.id === item.categoryId)!.name, named),
        ...(list.exclusions.length > 0 && { removed: list.exclusions }),
    });
}

/** Rebuilds a list from a file, matching template and category names against the library. */
export function parseListFile(source: string, library: Library): PackingList {
    const file    = read(source, 'list', ['name', 'season', 'departure', 'return', 'templates', 'removed', ...Object.values(SECTION_KEYS)]);
    const entries = readSections(file, '', 'done');
    const date    = (key: 'departure' | 'return') => {
        const value = file[key] ?? '';
        // Date rolls 30 February over into March, so check that the date survives unchanged
        const valid = typeof value === 'string' && (value === '' || (/^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toJSON()?.startsWith(value)));
        return valid ? (value as string) : fail(key, 'expected a date such as 2027-01-31');
    };
    const departure  = date('departure');
    const returnDate = date('return');
    if (departure && returnDate && returnDate < departure) {
        fail('return', 'is before the departure');
    }

    const listSeason = asSeason(file.season, 'season');

    // each section lists its categories in list order, so merge the two sequences into one that agrees with both
    const order: string[] = [];
    for (const { id } of SECTIONS) {
        const names = [...new Set(entries.filter((e) => e.section === id).map((e) => e.category))];
        names.forEach((name, i) => {
            if (!order.includes(name)) {
                const next = names.slice(i + 1).find((later) => order.includes(later));
                order.splice(next === undefined ? order.length : order.indexOf(next), 0, name);
            }
        });
    }
    const categories: ListCategory[] = order.map((name) => {
        const shared = library.categories.find((c) => normalizeName(c.name) === normalizeName(name));
        return { id: newId(), name, sourceId: shared?.id ?? null, ...(shared?.group && { group: shared.group }) };
    });

    return {
        id:         newId(),
        name:       asText(file.name, 'name'),
        ...(listSeason && { season: listSeason }),
        departure,
        returnDate,
        sources:    asList(file.templates, 'templates').map((value, i) => {
            const fields   = typeof value === 'string' ? { name: value } : asMap(value, `templates[${i + 1}]`, ['name', 'season']);
            const name     = asText(fields.name, `templates[${i + 1}]`);
            const template = library.templates.find((t) => normalizeName(t.name) === normalizeName(name));
            return { templateId: template?.id ?? `missing:${name}`, name, season: asSeason(fields.season, `templates[${i + 1}]`) };
        }),
        categories,
        items:      entries.map(({ name, notes, section, category, checked }) => ({
            id: newId(), name, notes, section, checked, categoryId: categories.find((c) => c.name === category)!.id,
        })),
        exclusions: asList(file.removed, 'removed').map((name, i) => normalizeName(asText(name, `removed[${i + 1}]`))),
    };
}
