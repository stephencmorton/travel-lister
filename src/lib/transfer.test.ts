import { describe, expect, it } from 'vitest';
import { generateList } from './generate';
import { resolveLibrary, saveTemplate } from './library';
import { emptyLibrary, emptyLists } from './model';
import { item, makeTemplate, testDefaults } from './test-helpers';
import { exportBackup, parseBackup, parseLibrary, parseLists } from './transfer';

const library = saveTemplate(emptyLibrary(), makeTemplate('mine', [item('Hat', 'c-clothes', 'pack', 'winter')]));
const list    = generateList({ name: 'Trip', departure: '', returnDate: '' }, [{ templateId: 'a', season: null }], resolveLibrary(library, testDefaults));
list.items[0].checked = true;
list.exclusions       = ['soap'];
const lists   = { ...emptyLists(), lists: [list] };

describe('export and import', () => {
    it('round trips a full backup, including checks, exclusions and ordering', () => {
        expect(parseBackup(exportBackup(library, lists))).toEqual({ library, lists });
    });

    it('loads data saved before default templates could be hidden', () => {
        const { hideDefaultTemplates, ...settings } = library.settings;
        expect(parseLibrary(JSON.stringify({ ...library, settings })).settings).toEqual(settings);
    });

    it('keep the season of a list, and reject one that is not summer or winter', () => {
        const seasonal = { ...lists, lists: [{ ...list, season: 'winter' as const }] };
        expect(parseBackup(exportBackup(library, seasonal)).lists).toEqual(seasonal);
        const bad = JSON.parse(exportBackup(library, seasonal));
        bad.lists.lists[0].season = 'spring';
        expect(() => parseBackup(JSON.stringify(bad))).toThrow('damaged');
    });

    it('keep the compact layout setting, and reject one that is not true or false', () => {
        const compact = { ...library, settings: { ...library.settings, compact: true } };
        expect(parseBackup(exportBackup(compact, lists)).library).toEqual(compact);
        expect(() => parseBackup(exportBackup(compact, lists).replace('"compact": true', '"compact": "yes"'))).toThrow('damaged');
    });

    it('keep the only-when-used flag, and reject one that is not true or false', () => {
        const flagged = { ...library, categories: [{ id: 'c-meat', name: 'Meat', onlyWhenUsed: true }] };
        expect(parseBackup(exportBackup(flagged, lists)).library).toEqual(flagged);
        expect(() => parseBackup(exportBackup(flagged, lists).replace('"onlyWhenUsed": true', '"onlyWhenUsed": "yes"'))).toThrow('damaged');
    });

    it('keep category groups in a backup, and reject a group that is not text', () => {
        const grouped = { ...library, categories: [{ id: 'c-meat', name: 'Meat', group: 'Groceries' }] };
        expect(parseBackup(exportBackup(grouped, lists)).library).toEqual(grouped);
        expect(() => parseBackup(exportBackup(grouped, lists).replace('"group": "Groceries"', '"group": 5'))).toThrow('damaged');
    });

    it('loads data and backups saved before templates could be favourited', () => {
        const { favoriteTemplates, ...old } = library;
        expect(parseLibrary(JSON.stringify(old)).favoriteTemplates).toEqual([]);
        expect(parseBackup(exportBackup(old as typeof library, lists)).library.favoriteTemplates).toEqual([]);
    });

    it.each([
        ['text',                                                  'not valid JSON'],
        ['null',                                                  'damaged'],
        ['{"app":"other"}',                                       'not a Travel Lister backup'],
        [exportBackup(library, lists).replace('"version": 1', '"version": 9'), 'version 9'],
        [exportBackup(library, lists).replace('"checked": true', '"checked": "yes"'), 'damaged'],
    ])('rejects a bad backup: %#', (source, message) => {
        expect(() => parseBackup(source)).toThrow(message);
    });

    it.each([
        ['an item in an unknown category', { ...list, items: [{ ...list.items[0], categoryId: 'x' }] }, 'items'],
        ['exclusions that are not a list', { ...list, exclusions: 'soap' as unknown as string[] },      'exclusions'],
    ])('rejects a backup with %s', (_, bad, message) => {
        expect(() => parseBackup(exportBackup(library, { ...lists, lists: [bad] }))).toThrow(message);
    });

    const twice = <T>(entries: T[]) => [...entries, entries[0]];
    const mine  = library.templates[0];
    const pets  = { id: 'c-pets', name: 'Pets' };

    it.each([
        ['templates',      { ...library, templates: twice(library.templates) },                  lists],
        ['template items', { ...library, templates: [{ ...mine, items: twice(mine.items) }] },   lists],
        ['categories',     { ...library, categories: [pets, pets] },                             lists],
        ['lists',          library,                                                              { ...lists, lists: twice(lists.lists) }],
        ['list categories', library,                                                             { ...lists, lists: [{ ...list, categories: twice(list.categories) }] }],
        ['list items',     library,                                                              { ...lists, lists: [{ ...list, items: twice(list.items) }] }],
    ])('rejects duplicate ids among %s', (_, badLibrary, badLists) => {
        expect(() => parseBackup(exportBackup(badLibrary, badLists))).toThrow('damaged');
    });

    it('reports newer stored data as a version problem', () => {
        expect(() => parseLibrary('{"version":2}')).toThrow('version 2');
        expect(() => parseLists('{"version":2}')).toThrow('version 2');
    });
});

describe('included templates in a backup', () => {
    const withIncludes = (includes: unknown) => {
        const backup = JSON.parse(exportBackup(saveTemplate(emptyLibrary(), { ...makeTemplate('c', []), includes: [{ id: 'a', name: 'Template a' }] }), lists));
        backup.library.templates[0].includes = includes;
        return JSON.stringify(backup);
    };

    it('keep the includes of a template', () => {
        expect(parseBackup(withIncludes([{ id: 'a', name: 'Template a' }])).library.templates[0].includes).toEqual([{ id: 'a', name: 'Template a' }]);
    });

    it('reject includes that are not a list of id and name', () => {
        expect(() => parseBackup(withIncludes('a'))).toThrow('damaged');
        expect(() => parseBackup(withIncludes([{ id: 'a' }]))).toThrow('damaged');
    });
});
