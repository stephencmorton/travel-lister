import { describe, expect, it } from 'vitest';
import {
    addItem, addTemplate, clearChecks, expandIncludes, generateList, groupList, pickerOrder, removeItem, reorderItems, reorderListCategories, reorderTemplateCategories,
    reuseSelection, updateItem, usedCategories,
} from './generate';
import { deleteTemplate, renameCategory, resolveLibrary, saveTemplate } from './library';
import { emptyLibrary, type PackingList, type Selection, type Template } from './model';
import { item, makeTemplate, testDefaults } from './test-helpers';

const library = resolveLibrary(emptyLibrary(), testDefaults);
const details = { name: 'Trip', departure: '2027-01-02', returnDate: '' };
const pick    = (templateId: string, season: Selection['season'] = null) => ({ templateId, season });
const make    = (...selections: Selection[]) => generateList(details, selections, library);
const names   = (list: PackingList) => list.items.map((i) => i.name);
const idOf    = (list: PackingList, name: string) => list.items.find((i) => i.name === name)!.id;
const headings = (list: PackingList) => list.categories.map((c) => c.name);

describe('generating a list', () => {
    it('stores details, sources in selection order and unchecked items', () => {
        const list = make(pick('b', 'winter'), pick('a'));
        expect(list).toMatchObject(details);
        expect(list.sources).toEqual([{ templateId: 'b', season: 'winter', name: 'Template b' }, { templateId: 'a', season: null, name: 'Template a' }]);
        expect(list.items.every((i) => !i.checked)).toBe(true);
    });

    it('deduplicates ignoring case and surrounding whitespace, and the first occurrence wins', () => {
        const list = make(pick('a'), pick('b'));
        expect(names(list)).toEqual(['Socks', 'Soap', 'Lock up']);
        expect(list.items[0]).toMatchObject({ section: 'pack', notes: '' });

        const reversed = make(pick('b'), pick('a'));
        expect(reversed.items[0]).toMatchObject({ name: 'SOCKS', section: 'prepare', notes: 'other' });
    });

    it('does not fuzzy match differently named items', () => {
        const list = addTemplate(make(pick('a')), makeTemplate('x', [item('Sock')]), null, library);
        expect(names(list)).toContain('Sock');
    });

    it.each([
        [null,     ['Socks', 'Soap', 'Lock up']],
        ['summer', ['Socks', 'Soap', 'Lock up', 'Shorts']],
        ['winter', ['Socks', 'Soap', 'Lock up', 'Scarf']],
    ] as const)('includes common items plus only the %s variation', (season, expected) => {
        expect(names(make(pick('a'), pick('b', season)))).toEqual(expected);
    });

    it('orders categories as first encountered, ignoring duplicates that are dropped', () => {
        expect(headings(make(pick('b', 'summer'), pick('a')))).toEqual(['Washing', 'Clothes', 'Home']);
    });

    it('rejects a selection of a missing template', () => {
        expect(() => make(pick('nope'))).toThrow('no longer exists');
    });

    it('is independent of later template and category changes', () => {
        const list   = make(pick('a'));
        const before = structuredClone(list);
        let   data   = renameCategory(emptyLibrary(), 'c-clothes', 'Apparel', testDefaults);
        data         = saveTemplate(data, makeTemplate('a', [item('Hat')]));
        resolveLibrary(data, testDefaults);
        expect(list).toEqual(before);
    });
});

describe('adding a template to an existing list', () => {
    it('keeps checks, edits and placements, appending only new items', () => {
        let list = make(pick('a'));
        list     = updateItem(list, idOf(list, 'Socks'), { checked: true, notes: 'wool', section: 'prepare' });
        list     = addItem(list, { name: 'Passport', categoryId: list.categories[0].id, section: 'pack', notes: '' });
        const next = addTemplate(list, library.templates[1], 'summer', library);
        expect(next.items.slice(0, list.items.length)).toEqual(list.items);
        expect(names(next)).toEqual(['Socks', 'Soap', 'Lock up', 'Passport', 'Shorts']);
        expect(next.sources).toHaveLength(2);
    });

    it('refuses a template the list already includes, whatever the variation', () => {
        const list = make(pick('b', 'summer'));
        expect(() => addTemplate(list, library.templates[1], 'winter', library)).toThrow('already includes');
    });

    it('matches a renamed category by its source, keeping the name the list already has', () => {
        const renamed = resolveLibrary(renameCategory(emptyLibrary(), 'c-clothes', 'Apparel', testDefaults), testDefaults);
        const list    = addTemplate(make(pick('a')), renamed.templates[1], 'summer', renamed);
        expect(headings(list)).toEqual(['Clothes', 'Washing', 'Home']);
    });

    it('falls back to matching a category by name, then creates it at the end', () => {
        const categories = [{ id: 'new-id', name: ' clothes ' }, { id: 'c-pets', name: 'Pets' }];
        const list       = addTemplate(make(pick('a')), makeTemplate('x', [item('Cap', 'new-id'), item('Leash', 'c-pets'), item('Odd', 'gone')]), null, { templates: [], categories });
        expect(headings(list)).toEqual(['Clothes', 'Washing', 'Home', 'Pets', 'Uncategorized']);
    });
});

describe('exclusions', () => {
    it('stops a removed item from returning with a later template', () => {
        let list = make(pick('a'));
        list     = removeItem(list, idOf(list, 'Socks'));
        expect(list.exclusions).toEqual(['socks']);
        expect(names(addTemplate(list, library.templates[1], null, library))).toEqual(['Soap', 'Lock up']);
    });

    it.each(['add', 'rename'])('is cleared when the name is restored manually by %s', (how) => {
        let list = make(pick('a'));
        list     = removeItem(list, idOf(list, 'Socks'));
        list     = how === 'add'
            ? addItem(list, { name: '  Socks', categoryId: list.categories[0].id, section: 'pack', notes: '' })
            : updateItem(list, idOf(list, 'Soap'), { name: 'socks' });
        expect(list.exclusions).toEqual([]);
    });

    it('is not created by renaming, or while another item of the same name remains', () => {
        let list = make(pick('a'));
        list     = updateItem(list, idOf(list, 'Socks'), { name: 'Wool socks' });
        list     = addItem(list, { name: 'Soap', categoryId: list.categories[0].id, section: 'pack', notes: '' });
        list     = removeItem(list, idOf(list, 'Soap'));
        expect(list.exclusions).toEqual([]);
        expect(removeItem(list, 'unknown')).toBe(list);
    });
});

describe('ordering and display', () => {
    it('reorders a subset of items and categories without disturbing the rest', () => {
        let list = make(pick('a'), pick('b', 'summer'));
        list     = reorderItems(list, [idOf(list, 'Shorts'), idOf(list, 'Socks')]);
        expect(names(list)).toEqual(['Shorts', 'Soap', 'Lock up', 'Socks']);
        list = reorderListCategories(list, [list.categories[2].id, list.categories[0].id]);
        expect(headings(list)).toEqual(['Home', 'Washing', 'Clothes']);
    });

    it('groups by section then category, omitting empty headings', () => {
        const shape = groupList(make(pick('a'))).map((s) => [s.title, s.groups.map((g) => g.category.name)]);
        expect(shape).toEqual([['To pack', ['Clothes', 'Washing']], ['To prepare beforehand', ['Home']]]);
    });

    it('can show completed items at the bottom of their category without changing the stored order', () => {
        let list = make(pick('a'), pick('b', 'summer'));
        list     = updateItem(list, idOf(list, 'Socks'), { checked: true });
        const shown = (bottom: boolean) => groupList(list, bottom)[0].groups[0].items.map((i) => i.name);
        expect(shown(false)).toEqual(['Socks', 'Shorts']);
        expect(shown(true)).toEqual(['Shorts', 'Socks']);
        expect(names(list)[0]).toBe('Socks');
        expect(clearChecks(list).items.some((i) => i.checked)).toBe(false);
    });
});

describe('template categories', () => {
    const items = [item('Soap', 'c-wash'), item('Socks'), item('Sponge', 'c-wash')];

    it('show in the order first used, and reordering them keeps the order within each', () => {
        expect(usedCategories(items, library.categories).map((c) => c.id)).toEqual(['c-wash', 'c-clothes']);
        expect(reorderTemplateCategories(items, ['c-clothes', 'c-wash']).map((i) => i.name)).toEqual(['Socks', 'Soap', 'Sponge']);
    });

    it('omits a category id that is not in the library', () => {
        expect(usedCategories([item('Mystery', 'missing')], library.categories)).toEqual([]);
    });
});

describe('reusing a template selection', () => {
    it('keeps order and seasons and names deleted templates', () => {
        const list    = make(pick('b', 'winter'), pick('a'));
        const reduced = resolveLibrary(deleteTemplate(emptyLibrary(), 'a', testDefaults), testDefaults);
        expect(reuseSelection(list, library)).toEqual({ selections: [pick('b', 'winter'), pick('a')], missing: [] });
        expect(reuseSelection(list, reduced)).toEqual({ selections: [pick('b', 'winter')], missing: ['Template a'] });
    });

    it('takes only the first variation of a template recorded twice', () => {
        const list = make(pick('b', 'winter'));
        list.sources.push({ templateId: 'b', name: 'Template b', season: 'summer' });
        expect(reuseSelection(list, library).selections).toEqual([pick('b', 'winter')]);
    });
});

describe('list season', () => {
    it('is applied to every template, and summer-only items are left out', () => {
        const winter = generateList({ name: 'Trip', departure: '', returnDate: '', season: 'winter' }, [pick('a'), pick('b')], library);
        expect(winter.season).toBe('winter');
        expect(winter.sources.map((s) => s.season)).toEqual(['winter', 'winter']);
        expect(names(winter)).toContain('Scarf');
        expect(names(winter)).not.toContain('Shorts');
    });
});

describe('category groups', () => {
    const categories = [
        { id: 'a', name: 'Meat', group: 'Groceries' },
        { id: 'b', name: 'Clothes' },
        { id: 'c', name: 'Fruit', group: 'Groceries' },
        { id: 'd', name: 'Gifts', group: 'Stuff' },
    ];

    it('offer general categories, then groups in use, then other groups, keeping order within each', () => {
        expect(pickerOrder(categories, [categories[3]]).map((c) => c.name)).toEqual(['Clothes', 'Gifts', 'Meat', 'Fruit']);
    });

    it('are copied into a list, so the list keeps them', () => {
        const grouped = { categories: [categories[0]], templates: [makeTemplate('t', [item('Ham', 'a')])] };
        const list    = generateList(details, [pick('t')], grouped);
        expect(list.categories[0]).toMatchObject({ name: 'Meat', group: 'Groceries' });
    });
});

describe('included templates', () => {
    const include = (template: Template, ...targets: Template[]): Template => ({ ...template, includes: targets.map(({ id, name }) => ({ id, name })) });

    it('expands own items first, then includes, transitively, each template once', () => {
        const inner  = makeTemplate('inner', [item('Plug')]);
        const middle = include(makeTemplate('middle', [item('Cable')]), inner);
        const outer  = include(makeTemplate('outer', [item('Bag')]), middle, inner);
        const self   = { ...outer, includes: [...(outer.includes ?? []), { id: 'outer', name: outer.name }] };
        expect(expandIncludes(self, [self, middle, inner])).toEqual({ items: [item('Bag'), item('Cable'), item('Plug')], missing: [] });
    });

    it('names a missing include without stopping the rest', () => {
        const orphan = { ...makeTemplate('x', [item('Hat')]), includes: [{ id: 'gone', name: 'Gone' }] };
        expect(expandIncludes(orphan, [orphan])).toEqual({ items: [item('Hat')], missing: ['Gone'] });
    });

    it('adds the included items to a generated list, while the list keeps only the template picked', () => {
        const lib  = resolveLibrary(saveTemplate(emptyLibrary(), include(makeTemplate('c', []), makeTemplate('a', []))), testDefaults);
        const list = generateList(details, [pick('c')], lib);
        expect(list.sources.map((s) => s.templateId)).toEqual(['c']);
        expect(names(list)).toEqual(['Socks', 'Soap', 'Lock up']);
    });
});
