import { describe, expect, it } from 'vitest';
import { DEFAULTS } from './defaults';
import {
    createCategory, createTemplate, deleteCategory, deleteTemplate, duplicateTemplate, isDefaultTemplate,
    renameCategory, reorderCategories, resolveLibrary, saveTemplate,
} from './library';
import { emptyLibrary, newId, normalizeName } from './model';
import { item, makeTemplate, testDefaults } from './test-helpers';

const resolve  = (data = emptyLibrary(), defaults = testDefaults) => resolveLibrary(data, defaults);
const catNames = (data = emptyLibrary(), defaults = testDefaults) => resolve(data, defaults).categories.map((c) => c.name);

describe('templates', () => {
    it('are the shipped defaults until the user changes something, with nothing stored', () => {
        expect(resolve()).toEqual({ categories: testDefaults.categories, templates: testDefaults.templates });
    });

    it('can be created, edited, duplicated and deleted', () => {
        const created = createTemplate(emptyLibrary(), '  ');
        let   data    = saveTemplate(created.data, { id: created.id, name: 'Mine', items: [item('Hat')] });
        const copy    = duplicateTemplate(data, created.id, testDefaults);
        const found   = resolve(copy.data).templates.find((t) => t.id === copy.id)!;
        expect(created.data.templates[0].name).toBe('New template');
        expect(found).toMatchObject({ name: 'Mine (copy)', items: [{ name: 'Hat' }] });
        expect(found.items[0].id).not.toBe('item-Hat');
        data = deleteTemplate(copy.data, created.id, testDefaults);
        expect(data.removedTemplates).toEqual([]);
        expect(resolve(data).templates.map((t) => t.id)).toEqual(['a', 'b', copy.id]);
        expect(() => duplicateTemplate(data, created.id, testDefaults)).toThrow('no longer exists');
    });

    it('that are edited defaults keep the user version across app updates', () => {
        const data    = saveTemplate(emptyLibrary(), makeTemplate('a', [item('My socks')]));
        const updated = { ...testDefaults, templates: [makeTemplate('a', [item('New')]), makeTemplate('b', [item('Improved')]), makeTemplate('c', [])] };
        expect(resolve(data, updated).templates.map((t) => t.items[0]?.name)).toEqual(['My socks', 'Improved', undefined]);
    });

    it('that are deleted defaults stay deleted', () => {
        const data = deleteTemplate(saveTemplate(emptyLibrary(), makeTemplate('a', [])), 'a', testDefaults);
        expect(data.templates).toEqual([]);
        expect(resolve(data).templates.map((t) => t.id)).toEqual(['b']);
    });

    it('that the user changed survive a default being dropped from the app', () => {
        const data = saveTemplate(emptyLibrary(), makeTemplate('a', [item('Kept')]));
        expect(resolve(data, { ...testDefaults, templates: [] }).templates.map((t) => t.id)).toEqual(['a']);
    });
});

describe('categories', () => {
    it('can be created, renamed and reordered', () => {
        let data = createCategory(emptyLibrary(), ' Pets ', testDefaults);
        data     = renameCategory(data, 'c-wash', 'Toiletries', testDefaults);
        const pets = resolve(data).categories.find((c) => c.name === 'Pets')!.id;
        data     = reorderCategories(data, [pets, 'c-clothes', 'c-wash', 'c-home'], testDefaults);
        expect(catNames(data)).toEqual(['Pets', 'Clothes', 'Toiletries', 'Home']);
    });

    it.each(['', '   ', 'home', ' HOME '])('refuse the blank or duplicate name "%s"', (name) => {
        expect(() => createCategory(emptyLibrary(), name, testDefaults)).toThrow();
        expect(() => renameCategory(emptyLibrary(), 'c-wash', name, testDefaults)).toThrow();
    });

    it('cannot be deleted while a template references them', () => {
        expect(() => deleteCategory(emptyLibrary(), 'c-clothes', testDefaults)).toThrow('Template a, Template b');
    });

    it('can be deleted once unreferenced, and stay deleted', () => {
        let data = createCategory(emptyLibrary(), 'Pets', testDefaults);
        data     = deleteCategory(data, data.categories[0].id, testDefaults);
        data     = deleteTemplate(data, 'a', testDefaults);
        data     = deleteCategory(data, 'c-home', testDefaults);
        expect(catNames(data)).toEqual(['Clothes', 'Washing']);
        expect(data.removedCategories).toEqual(['c-home']);
    });

    it('come back if an app update adds a default template that uses a deleted one', () => {
        const data    = { ...emptyLibrary(), removedCategories: ['c-home'], removedTemplates: ['a'] };
        const updated = { ...testDefaults, templates: [...testDefaults.templates, makeTemplate('c', [item('Keys', 'c-home')])] };
        expect(catNames(data)).not.toContain('Home');
        expect(catNames(data, updated)).toContain('Home');
    });

    it('from an app update merge into a user category of the same name', () => {
        const data = createCategory(emptyLibrary(), 'pets', testDefaults);
        const mine = data.categories[0].id;
        const next = {
            categories: [...testDefaults.categories, { id: 'c-pets', name: 'Pets' }],
            templates:  [makeTemplate('p', [item('Leash', 'c-pets')])],
        };
        expect(catNames(data, next).filter((n) => normalizeName(n) === 'pets')).toEqual(['pets']);
        expect(resolve(data, next).templates[0].items[0].categoryId).toBe(mine);
    });

    it('that are unknown are shown as Uncategorized rather than hiding items', () => {
        const data = saveTemplate(emptyLibrary(), makeTemplate('z', [item('Thing', 'missing')]));
        expect(catNames(data)).toContain('Uncategorized');
    });
});

describe('shipped defaults', () => {
    const categoryIds = new Set(DEFAULTS.categories.map((c) => c.id));

    it('have unique ids and only reference shipped categories', () => {
        const items = DEFAULTS.templates.flatMap((t) => t.items);
        const ids   = [...DEFAULTS.categories, ...DEFAULTS.templates, ...items].map((entry) => entry.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(items.filter((i) => !categoryIds.has(i.categoryId))).toEqual([]);
        expect(isDefaultTemplate('tpl-ski')).toBe(true);
        expect(isDefaultTemplate(newId())).toBe(false);
    });
});
