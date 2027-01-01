import { describe, expect, it } from 'vitest';
import { generateList, removeItem, updateItem } from './generate';
import { resolveLibrary } from './library';
import { emptyLibrary, type PackingList } from './model';
import { item, makeTemplate, testDefaults } from './test-helpers';
import { listToYaml, parseDefaults, parseListFile, parseTemplatesFile, templateSignature, templatesToYaml } from './yaml';

const library = resolveLibrary(emptyLibrary(), testDefaults);
const details = { name: 'Trip: 2027', departure: '2027-01-02', returnDate: '' };

/** A list without its ids, showing what a file must preserve. */
function content({ categories, items, sources, id, ...rest }: PackingList) {
    const named = items.map(({ id: itemId, categoryId, ...item }) => ({ ...item, category: categories.find((c) => c.id === categoryId)! }));
    // only the order within a section and category is visible, so only that is compared
    const group = (item: (typeof named)[number]) => `${item.section}/${item.category.name}`;
    named.sort((a, b) => group(a).localeCompare(group(b)));
    return { ...rest, sources, items: named.map(({ category, ...item }) => ({ ...item, category: category.name, source: category.sourceId })) };
}

const bySection = (list: PackingList) => (['pack', 'prepare'] as const).map((section) => content(list).items.filter((i) => i.section === section));

describe('list files', () => {
    let list = generateList(details, [{ templateId: 'a', season: null }, { templateId: 'b', season: 'winter' }], library);
    list     = updateItem(list, list.items[0].id, { checked: true, notes: 'wool: "warm"' });
    list     = removeItem(list, list.items[1].id);

    it('are readable, naming things and leaving out ids and empty values', () => {
        expect(listToYaml(list)).toBe([
            'travel-lister: list',
            'name: "Trip: 2027"',
            'departure: 2027-01-02',
            'templates:',
            '  - Template a',
            '  - name: Template b',
            '    season: winter',
            'to pack:',
            '  Clothes:',
            '    - name: Socks',
            '      notes: \'wool: "warm"\'',
            '      done: true',
            '    - Scarf',
            'to prepare:',
            '  Home:',
            '    - Lock up',
            'removed:',
            '  - soap',
            '',
        ].join('\n'));
    });

    it('round trip everything but ids', () => {
        expect(content(parseListFile(listToYaml(list), library))).toEqual(content(list));
    });

    it.each(['2025', 'true', 'null', '- dash', '# hash', 'a: b', '[x]', "it's", '007', '~'])('keep the name %s as text', (name) => {
        const odd = updateItem(list, list.items[0].id, { name });
        expect(parseListFile(listToYaml(odd), library).items[0].name).toBe(name);
    });

    it('keep the category order of each section when the sections differ', () => {
        const source = ['travel-lister: list', 'name: x', 'to pack:', '  B: [one]', 'to prepare:', '  A: [two]', '  B: [three]'].join('\n');
        const parsed = parseListFile(source, library);
        expect(parsed.categories.map((c) => c.name)).toEqual(['A', 'B']);
        expect(bySection(parseListFile(listToYaml(parsed), library))).toEqual(bySection(parsed));
    });

    it('mark a source template that is not found as missing', () => {
        const parsed = parseListFile('travel-lister: list\nname: x\ntemplates: [Gone]', library);
        expect(parsed.sources).toEqual([{ templateId: 'missing:Gone', name: 'Gone', season: null }]);
        expect(parsed.items).toEqual([]);
    });
});

describe('templates files', () => {
    const templates = [makeTemplate('x', [item('Socks'), item('Shorts', 'c-clothes', 'pack', 'summer'), item('Lock up', 'c-home', 'prepare', null, 'back door')])];

    it('round trip everything but ids', () => {
        const file = parseTemplatesFile(templatesToYaml(library.categories, templates));
        expect(file.categories).toEqual([{ name: 'Clothes' }, { name: 'Washing' }, { name: 'Home' }]);
        expect(templateSignature(file.templates[0])).toBe(templateSignature(templates[0], library.categories));
    });

    it('signatures use an empty category name when a stored category is missing', () => {
        expect(templateSignature(makeTemplate('x', [item('Socks', 'missing')]))).toContain('Socks');
    });

    it.each([
        ['key: [unclosed',                                                                  'not valid YAML'],
        ['just text',                                                                       'not a Travel Lister templates file'],
        ['travel-lister: list\nname: x',                                                    'Import it from the Lists page'],
        ['travel-lister: templates\ntemplates: oops',                                       'templates: expected a list'],
        ['travel-lister: templates\ntemplates:\n  - to pack: {}',                           'templates[1].name'],
        ['travel-lister: templates\ntemplates:\n  - name: x\n    to prepair: {}',           'unknown entry "to prepair"'],
        ['travel-lister: templates\ntemplates:\n  - name: x\n    to pack: [a]',             'expected "key: value"'],
        ['travel-lister: templates\ntemplates:\n  - name: x\n    to pack:\n      C:\n        - Check: passport', 'templates[1].to pack.C[1]: unknown entry "Check"'],
        ['travel-lister: templates\ntemplates:\n  - name: x\n    to pack:\n      C:\n        - {name: a, season: spring}', 'season must be'],
    ])('reject a bad file, saying where: %#', (source, message) => {
        expect(() => parseTemplatesFile(source)).toThrow(message);
    });

    it.each([
        ['name: x\ndeparture: tomorrow',                             'departure: expected a date'],
        ['name: x\ndeparture: 2027-02-30',                           'departure: expected a date'],
        ['name: x\nreturn: 2027-13-01',                              'return: expected a date'],
        ['name: x\ndeparture: 2027-01-05\nreturn: 2027-01-04',       'return: is before the departure'],
        ['name: x\nto pack:\n  C:\n    - {name: a, done: maybe}',    'done must be true or false'],
    ])('reject a bad list file: %#', (body, message) => {
        expect(() => parseListFile(`travel-lister: list\n${body}`, library)).toThrow(message);
    });

    it('reject shipped defaults that name an unknown category', () => {
        expect(() => parseDefaults('travel-lister: defaults\ntemplates:\n  - id: t\n    name: T\n    to pack:\n      Nope: [a]')).toThrow('unknown category "Nope"');
    });
});

describe('list season in files', () => {
    it('round trips, and lists made before the season was set have none', () => {
        const plain  = generateList({ name: 'Trip', departure: '', returnDate: '' }, [{ templateId: 'a', season: null }], library);
        const seasonal = { ...plain, season: 'summer' as const };
        expect(listToYaml(seasonal)).toContain('season: summer');
        expect(parseListFile(listToYaml(seasonal), library).season).toBe('summer');
        expect(parseListFile(listToYaml(plain), library).season).toBeUndefined();
    });
});

describe('list dates and category groups in files', () => {
    it('round trips a return date and a grouped shared category', () => {
        const groupedLibrary = resolveLibrary(emptyLibrary(), {
            ...testDefaults,
            categories: [...testDefaults.categories, { id: 'c-food', name: 'Food', group: 'Groceries' }],
        });
        const parsed = parseListFile('travel-lister: list\nname: Trip\nreturn: 2027-02-10\nto pack:\n  Food: [Snacks]', groupedLibrary);
        expect(parsed.returnDate).toBe('2027-02-10');
        expect(parsed.categories[0]).toMatchObject({ name: 'Food', group: 'Groceries' });
        expect(listToYaml(parsed)).toContain('return: 2027-02-10');
    });
});

describe('category groups in files', () => {
    const groceries = { id: 'c-meat', name: 'Meat', group: 'Groceries' };
    const clothes   = { id: 'c-clothes', name: 'Clothing' };

    it('round trip, with groups written only where set', () => {
        const source = templatesToYaml([groceries, clothes], []);
        expect(source).toContain('- name: Meat\n    group: Groceries');
        expect(parseTemplatesFile(source).categories).toEqual([{ name: 'Meat', group: 'Groceries' }, { name: 'Clothing' }]);
    });

    it.each([
        ['a group that is not text', 'categories:\n  - name: Meat\n    group: [x]', 'categories[1].group'],
        ['an unknown key', 'categories:\n  - name: Meat\n    colour: red', 'unknown entry "colour"'],
    ])('rejects %s', (_, body, message) => {
        expect(() => parseTemplatesFile(`travel-lister: templates\n${body}`)).toThrow(message);
    });
});

describe('included templates in files', () => {
    it('write includes by name and read them back', () => {
        const parent = { ...makeTemplate('p', [item('Hat')]), includes: [{ id: 'x', name: 'Electronics' }] };
        const file   = parseTemplatesFile(templatesToYaml(library.categories, [parent]));
        expect(file.templates[0].include).toEqual(['Electronics']);
        expect(templateSignature(file.templates[0])).toBe(templateSignature(parent, library.categories));
    });

    it('treat a change to includes alone as a different template', () => {
        const plain = makeTemplate('p', [item('Hat')]);
        expect(templateSignature({ ...plain, includes: [{ id: 'x', name: 'Electronics' }] })).not.toBe(templateSignature(plain));
    });

    it('map shipped includes from names to ids, and reject an unknown name', () => {
        const source = 'travel-lister: defaults\ntemplates:\n  - id: t\n    name: T\n    include: [U]\n  - id: u\n    name: U\n';
        expect(parseDefaults(source).templates[0].includes).toEqual([{ id: 'u', name: 'U' }]);
        expect(() => parseDefaults('travel-lister: defaults\ntemplates:\n  - id: t\n    name: T\n    include: [Nope]')).toThrow('unknown template "Nope"');
    });
});
